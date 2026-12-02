import asyncio
from collections import OrderedDict, deque
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, Mock

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app
from app.routers import club, cron, meta, player
from app.services import brawl_api
from app.tasks import crawler_task

REPO_ROOT = Path(__file__).resolve().parents[2]
client = TestClient(app)


# --- Issue #1: CORS hardening ---


@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost:3000",
        "https://brawl-lab.sozai-hub.com",
        "https://brawl-analytics.pages.dev",
        "https://preview-123.brawl-analytics.pages.dev",
    ],
)
def test_cors_allows_trusted_origins(origin):
    response = client.options(
        "/",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "Content-Type, auto-sync-token",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == origin


@pytest.mark.parametrize(
    "origin",
    [
        "https://evil.pages.dev",
        "https://brawl-analytics.pages.dev.attacker.example",
        "https://a.b.brawl-analytics.pages.dev",
        "http://brawl-analytics.pages.dev",
        "https://not-brawl-analytics.pages.dev",
    ],
)
def test_cors_rejects_untrusted_origins(origin):
    response = client.options(
        "/",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in response.headers


def test_cors_restricts_methods_and_headers():
    disallowed_method = client.options(
        "/",
        headers={
            "Origin": "https://brawl-lab.sozai-hub.com",
            "Access-Control-Request-Method": "DELETE",
        },
    )
    assert disallowed_method.status_code == 400

    disallowed_header = client.options(
        "/",
        headers={
            "Origin": "https://brawl-lab.sozai-hub.com",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "X-Unexpected-Header",
        },
    )
    assert disallowed_header.status_code == 400


# --- Issue #3: Crawler deduplication and tag normalization ---


def test_crawler_deduplicate_records_normalizes_keys():
    records = [
        {"player_tag": "#abco", "name": "Old"},
        {"player_tag": "ABC0", "name": "New"},
        {"player_tag": "", "name": "Empty"},
        {"club_tag": "#2yrpuorvv", "name": "ClubA"},
    ]
    deduped = crawler_task.deduplicate_records(records, "player_tag")
    assert len(deduped) == 1
    assert deduped[0]["name"] == "New"


def test_crawler_deduplicates_players_and_clubs_with_tag_variants(monkeypatch):
    db = Mock()
    db.table.return_value.select.return_value.in_.return_value.execute.return_value.data = []
    db.table.return_value.select.return_value.execute.return_value.count = 0

    monkeypatch.setattr(crawler_task, "get_db", lambda: db)
    # Seed tag uses lowercase and letter 'O'; club members will also return '#ABC0'
    monkeypatch.setattr(crawler_task, "select_anchor_tags", lambda database: {"#abco"})
    monkeypatch.setattr(crawler_task, "select_elite_refresh_tags", lambda database, excluded: ["ABC0", "DEF0"])

    async def fake_get_player(tag):
        clean = crawler_task._normalize_tag(tag)
        if clean == "ABC0":
            return {
                "tag": "#ABC0",
                "name": "Alpha",
                "rankedRank": 16,
                "club": {"tag": "#clubo1"},
            }
        if clean == "DEF0":
            return {
                "tag": "#DEF0",
                "name": "Beta",
                "rankedRank": 16,
                "club": {"tag": "CLUB01"},
            }
        return {"tag": f"#{clean}", "name": "Gamma", "rankedRank": 13, "club": {}}

    async def fake_battlelog(tag):
        clean = crawler_task._normalize_tag(tag)
        return {
            "items": [
                {
                    "battleTime": "20261201T120000.000Z",
                    "event": {"mode": "brawlBall", "map": "Test Map"},
                    "battle": {
                        "type": "soloRanked",
                        "result": "victory",
                        "teams": [
                            [{"tag": f"#{clean}", "brawler": {"name": "COLT"}}],
                            [{"tag": "#GHI0", "brawler": {"name": "BULL"}}],
                        ],
                    },
                }
            ]
        }

    async def fake_get_club(ctag):
        return {"tag": "#CLUB01", "name": "Test Club", "trophies": 100000}

    async def fake_get_club_members(ctag):
        return {"items": [{"tag": "#ABCO"}, {"tag": "#ghio"}]}

    monkeypatch.setattr(crawler_task, "get_player", fake_get_player)
    monkeypatch.setattr(crawler_task, "get_player_battlelog", fake_battlelog)
    monkeypatch.setattr(crawler_task, "get_club", fake_get_club)
    monkeypatch.setattr(crawler_task, "get_club_members", fake_get_club_members)

    result = asyncio.run(crawler_task.run_crawler_task(aggregate=False))
    upserts = {}
    for table_call, upsert_call in zip(
        [c for c in db.table.call_args_list if c.args[0] in ("players", "clubs", "match_raw_history")],
        db.table.return_value.upsert.call_args_list,
    ):
        pass

    # Inspect all upsert payloads directly by schema shape.
    player_rows = []
    club_rows = []
    for call in db.table.return_value.upsert.call_args_list:
        batch = call.args[0]
        if batch and "unlocked_characters" in batch[0]:
            player_rows.extend(batch)
        elif batch and "club_tag" in batch[0]:
            club_rows.extend(batch)

    player_tags = [row["player_tag"] for row in player_rows]
    club_tags = [row["club_tag"] for row in club_rows]
    assert len(player_tags) == len(set(player_tags))
    assert set(player_tags) == {"ABC0", "DEF0", "GHI0"}
    assert club_tags == ["CLUB01"]
    assert result["clubs_fetched"] == 1


# --- Issue #5: Search LIKE escape, query limit, bounded LRU cache, enrich cap, generic 500 ---


def test_player_and_club_search_escape_like_wildcards_and_enforce_length(monkeypatch):
    player_db = MagicMock()
    player_query = player_db.table.return_value.select.return_value.not_.like.return_value.or_.return_value
    player_query.ilike.return_value.order.return_value.limit.return_value.execute.return_value.data = []
    monkeypatch.setattr(player, "get_db", lambda: player_db)

    res = client.get("/player/search", params={"q": r"100%_a\b"})
    assert res.status_code == 200
    assert res.json() == []
    player_query.ilike.assert_called_once_with("name", r"%100\%\_a\\b%")

    # Whitespace-only query returns [] without querying DB.
    player_query.ilike.reset_mock()
    res_blank = client.get("/player/search", params={"q": "   "})
    assert res_blank.status_code == 200
    assert res_blank.json() == []
    player_query.ilike.assert_not_called()

    # Over-length query is rejected with 422.
    assert client.get("/player/search", params={"q": "a" * 65}).status_code == 422

    club_db = MagicMock()
    club_query = club_db.table.return_value.select.return_value
    club_query.ilike.return_value.order.return_value.limit.return_value.execute.return_value.data = []
    monkeypatch.setattr(club, "get_db", lambda: club_db)

    club_res = client.get("/club/search", params={"q": r"top_%_\club"})
    assert club_res.status_code == 200
    assert club_res.json() == []
    club_query.ilike.assert_called_once_with("name", r"%top\_\%\_\\club%")
    assert client.get("/club/search", params={"q": "c" * 65}).status_code == 422


def test_player_search_enrich_cache_is_bounded_lru(monkeypatch):
    monkeypatch.setattr(player, "_PLAYER_SEARCH_ENRICH_CACHE", OrderedDict())
    monkeypatch.setattr(player, "_ENRICH_CACHE_MAX_SIZE", 2)

    player._set_enrich_cache("AAA", 1, 10, now=100.0)
    player._set_enrich_cache("BBB", 2, 11, now=101.0)
    # Touch AAA so BBB becomes the least recently used entry.
    assert player._get_enrich_cache("AAA", now=102.0) == {"icon_id": 1, "highest_ranked_rank": 10}
    player._set_enrich_cache("CCC", 3, 12, now=103.0)

    assert list(player._PLAYER_SEARCH_ENRICH_CACHE.keys()) == ["AAA", "CCC"]


def test_player_search_caps_external_enrich_calls_and_respects_cooldown(monkeypatch):
    db = MagicMock()
    rows = [{"player_tag": f"P{i}", "name": f"Player{i}", "trophies": 1000 - i} for i in range(10)]
    db.table.return_value.select.return_value.not_.like.return_value.or_.return_value.ilike.return_value.order.return_value.limit.return_value.execute.return_value.data = rows

    monkeypatch.setattr(player, "get_db", lambda: db)
    monkeypatch.setattr(player, "_PLAYER_SEARCH_ENRICH_CACHE", OrderedDict())
    monkeypatch.setattr(player, "_SEARCH_ENRICH_CALL_TIMESTAMPS", deque())
    monkeypatch.setattr(player, "is_rate_limited", lambda: False)

    fake_get_player = AsyncMock(return_value={"icon": {"id": 28000099}, "highestAllTimeRankedRank": 18})
    monkeypatch.setattr(player, "get_player", fake_get_player)

    res = client.get("/player/search", params={"q": "Player"})
    assert res.status_code == 200
    assert len(res.json()) == 10
    assert fake_get_player.await_count == player._SEARCH_ENRICH_MAX_PER_REQUEST

    # When upstream is in cooldown, no external enrich calls are issued.
    fake_get_player.reset_mock()
    monkeypatch.setattr(player, "_PLAYER_SEARCH_ENRICH_CACHE", OrderedDict())
    monkeypatch.setattr(player, "is_rate_limited", lambda: True)
    res_cooldown = client.get("/player/search", params={"q": "Player"})
    assert res_cooldown.status_code == 200
    assert fake_get_player.await_count == 0


def test_500_errors_do_not_leak_internal_exception_details(monkeypatch):
    async def broken_gather(*args, **kwargs):
        for coro in args:
            if hasattr(coro, "close"):
                coro.close()
        raise RuntimeError("secret-internal-dsn-password")

    monkeypatch.setattr(club.asyncio, "gather", broken_gather)
    res = client.get("/club/2YRPU8RVV")
    assert res.status_code == 500
    assert "secret-internal-dsn-password" not in res.text

    meta.clear_meta_cache()
    failing_db = MagicMock()
    failing_db.table.side_effect = RuntimeError("internal-pg-secret-error")
    with pytest.raises(HTTPException) as exc_info:
        meta._get_cached_macro_data(failing_db)
    assert exc_info.value.status_code == 500
    assert "internal-pg-secret-error" not in str(exc_info.value.detail)


# --- Issue #6: Initial 6 tables RLS & privilege migration ---


def test_initial_tables_rls_migration_covers_all_six_tables():
    migration_path = REPO_ROOT / "supabase" / "migrations" / "20261202140152_enable_rls_initial_tables.sql"
    sql = migration_path.read_text(encoding="utf-8")
    for table in (
        "players",
        "match_raw_history",
        "macro_map_stats",
        "dynamic_counters",
        "player_map_stats",
        "season_booster_characters",
    ):
        assert f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY;" in sql
        assert f"REVOKE ALL ON public.{table} FROM PUBLIC, anon, authenticated;" in sql
        assert f"GRANT ALL ON public.{table} TO service_role;" in sql


# --- Issue #7: daily-calc sync, dead cache removal, Retry-After cap, workflows ---


def test_daily_calc_endpoint_defaults_to_sync_and_requires_secret(monkeypatch):
    from app.scripts import daily_calc

    calls = []

    def fake_run():
        calls.append("ran")
        return {"macro_stats_count": 12, "dynamic_counters_count": 34, "dynamic_synergies_count": 56}

    monkeypatch.setattr("app.routers.cron.CRON_SECRET", "test-cron-secret")
    monkeypatch.setattr(daily_calc, "run_daily_calculation", fake_run)

    assert client.post("/api/cron/daily-calc").status_code == 401

    ok = client.post("/api/cron/daily-calc", headers={"cron-secret": "test-cron-secret"})
    assert ok.status_code == 200
    assert ok.json() == {
        "status": "completed",
        "result": {"macro_stats_count": 12, "dynamic_counters_count": 34, "dynamic_synergies_count": 56},
    }
    assert calls == ["ran"]

    async_res = client.post("/api/cron/daily-calc?sync=false", headers={"cron-secret": "test-cron-secret"})
    assert async_res.status_code == 200
    assert async_res.json()["status"] == "accepted"


def test_unused_counter_and_synergy_caches_removed():
    assert not hasattr(meta, "_get_cached_counters_for_char")
    assert not hasattr(meta, "_get_cached_synergies")
    assert not hasattr(meta, "_COUNTERS_CACHE")
    assert not hasattr(meta, "_SYNERGIES_CACHE")
    main_src = (REPO_ROOT / "backend" / "app" / "main.py").read_text(encoding="utf-8")
    assert "_get_cached_counters_for_char" not in main_src


def test_retry_delay_bounds_integer_and_http_date_values():
    assert brawl_api._retry_delay("0") == 1.0
    assert brawl_api._retry_delay("60") == 60.0
    assert brawl_api._retry_delay(" 45 ") == 45.0
    assert brawl_api._retry_delay("9999999999") == 300.0
    assert brawl_api._retry_delay("not-a-date") == 30.0
    assert brawl_api._retry_delay(None) == 30.0

    far_future = format_datetime(datetime.now(timezone.utc) + timedelta(hours=5), usegmt=True)
    assert brawl_api._retry_delay(far_future) == 300.0

    past_date = format_datetime(datetime.now(timezone.utc) - timedelta(minutes=5), usegmt=True)
    assert brawl_api._retry_delay(past_date) == 1.0


def test_workflows_have_permissions_concurrency_and_cache_clear():
    for name in ("daily-calc.yml", "weekly-calc.yml", "db-cleanup.yml"):
        content = (REPO_ROOT / ".github" / "workflows" / name).read_text(encoding="utf-8")
        assert "permissions:\n  contents: read" in content
        assert "concurrency:" in content
        assert "cancel-in-progress: false" in content

    weekly = (REPO_ROOT / ".github" / "workflows" / "weekly-calc.yml").read_text(encoding="utf-8")
    assert "/meta/clear-cache" in weekly
