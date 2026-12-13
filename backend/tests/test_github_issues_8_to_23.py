import asyncio
import math
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.algorithm import recommender, statistics
from app.main import app
from app.routers import club, cron, meta, player
from app.scripts import daily_calc
from app.services import brawl_api, brawler_pages, history_cache, player_analysis, player_auto_sync
from app.tasks import cleanup_task, crawler_task

client = TestClient(app)
REPO_ROOT = Path(__file__).resolve().parents[2]


# --- Issue #8: meta.py & match.py validation / cache pollution / DoS protection ---

def test_issue_8_meta_rejects_invalid_type_and_bounds_categories_cache(monkeypatch):
    meta.clear_meta_cache()
    monkeypatch.setattr(meta, "get_db", lambda: None)
    monkeypatch.setattr(meta, "_get_cached_macro_data", lambda db: [
        {"character_id": "colt", "match_type": "ranked", "mode": "brawlBall", "map_id": "Center Stage",
         "total_matches": 50, "total_wins": 30, "weighted_matches": 40.0, "weighted_wins": 24.0},
    ])

    bad_cat = client.get("/meta/categories?type=evil_key")
    assert bad_cat.status_code == 422
    assert "evil_key" not in meta._CATEGORIES_CACHE["data"]

    bad_tier = client.get("/meta/tier-list?type=invalid_cohort")
    assert bad_tier.status_code == 422

    ok_cat = client.get("/meta/categories?type=global")
    assert ok_cat.status_code == 200
    assert "global" in meta._CATEGORIES_CACHE["data"]
    assert isinstance(meta._CATEGORIES_CACHE["data"]["global"], tuple)


def test_issue_8_missing_character_or_empty_scope_skips_pair_rpc(monkeypatch):
    monkeypatch.setattr(meta, "get_db", lambda: None)
    monkeypatch.setattr(meta, "_get_cached_macro_data", lambda db: [
        {"character_id": "colt", "match_type": "gachi", "mode": "brawlBall", "map_id": "Center Stage",
         "total_matches": 50, "total_wins": 30, "weighted_matches": 40.0, "weighted_wins": 24.0},
    ])
    pair_calls = []
    monkeypatch.setattr(meta, "_contextual_pairs", lambda *args, **kwargs: pair_calls.append(args) or {})

    # Unknown detail character must not invoke _contextual_pairs
    res = meta.get_character_detail("nonexistent_brawler_xyz", type="gachi")
    assert res["total_matches"] == 0
    assert pair_calls == []

    # Empty map scope must not invoke _contextual_pairs
    tier = meta.get_tier_list(type="gachi", sub_type="map", id="Nonexistent Map", include_details=True)
    assert tier["characters"] == {}
    assert pair_calls == []


def test_issue_8_match_simulate_returns_501_without_db_and_validates_pick_request(monkeypatch):
    from app import database
    monkeypatch.setattr(database, "get_db", lambda: (_ for _ in ()).throw(AssertionError("DB must not be called")))

    sim = client.get("/match/some-match-id/simulate")
    assert sim.status_code == 501

    too_many_allies = client.post("/match/recommend", json={
        "map_id": "Center Stage",
        "mode": "brawlBall",
        "allies": ["a", "b", "c", "d", "e", "f"],
        "opponents": [],
        "bans": [],
        "pick_turn": 1,
        "is_proxy_pick": True,
    })
    assert too_many_allies.status_code == 422


# --- Issue #9: database.py thread-safe init & error on missing credentials ---

def test_issue_9_database_init_is_thread_safe_and_fails_closed_without_creds(monkeypatch):
    from app import database
    monkeypatch.setattr(database, "_db_client", None)
    monkeypatch.setattr(database, "SUPABASE_URL", "")
    monkeypatch.setattr(database, "SUPABASE_KEY", "")
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_KEY", raising=False)
    with pytest.raises(RuntimeError, match="not configured"):
        database.get_db()

    created = []
    monkeypatch.setattr(database, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(database, "SUPABASE_KEY", "test-key")
    monkeypatch.setattr(database, "create_client", lambda url, key: created.append((url, key)) or object())
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(pool.map(lambda _: database.get_db(), range(6)))
    assert len(created) == 1
    assert len({id(r) for r in results}) == 1


# --- Issue #10: cron.py lock, default sync=True, safe pruning ---

def test_issue_10_cron_defaults_to_sync_and_rejects_concurrent_runs(monkeypatch):
    monkeypatch.setattr("app.routers.cron.CRON_SECRET", "secret")
    started = asyncio.Event()
    release = asyncio.Event()

    async def slow_crawler(report=None, aggregate=False):
        started.set()
        await release.wait()
        return {"battle_records_fetched": 1}

    monkeypatch.setattr(cron, "run_crawler_task", slow_crawler)

    async def scenario():
        task1 = asyncio.create_task(cron.trigger_batch(background_tasks=Mock(), sync=True, secret="secret"))
        await started.wait()
        with pytest.raises(cron.HTTPException) as exc:
            await cron.trigger_batch(background_tasks=Mock(), sync=True, secret="secret")
        assert exc.value.status_code == 409
        release.set()
        res = await task1
        assert res["status"] == "completed"

    asyncio.run(scenario())


def test_issue_10_prune_batch_runs_preserves_active_entries():
    cron._batch_runs.clear()
    try:
        for i in range(25):
            cron._batch_runs[f"done-{i}"] = {"status": "completed", "stage": "done"}
        cron._batch_runs["active-1"] = {"status": "running", "stage": "fetching"}
        cron._prune_batch_runs(20)
        assert "active-1" in cron._batch_runs
        assert len(cron._batch_runs) == 20
    finally:
        cron._batch_runs.clear()


# --- Issue #11: tag format validation, POST /sync, club.py error mapping, requirements.txt ---

def test_issue_11_tag_validation_and_post_sync_and_club_errors(monkeypatch):
    assert client.get("/player/INVALID_TAG!/dashboard").status_code == 422
    assert client.get("/player/INVALID_TAG!/analysis").status_code == 422
    assert client.post("/player/INVALID_TAG!/sync").status_code == 422
    assert client.get("/player/2PP/sync").status_code == 405
    assert client.get("/club/INVALID_TAG!").status_code == 422

    monkeypatch.setattr(club, "get_club", AsyncMock(return_value={"name": "MyClub"}))
    monkeypatch.setattr(club, "get_club_members", AsyncMock(side_effect=brawl_api.BrawlAPIRateLimited("429")))
    resp = client.get("/club/2YRPU8RVV")
    assert resp.status_code == 503

    req_text = (REPO_ROOT / "backend" / "requirements.txt").read_text(encoding="utf-8")
    lines = [line.strip() for line in req_text.splitlines() if line.strip() and not line.strip().startswith("#")]
    assert any(line.startswith("httpx==") for line in lines)
    assert all("==" in line for line in lines)


# --- Issue #12, #13, #14, #15: workflows, cleanup_task, SQL migrations ---

def test_issue_12_and_13_workflows_and_cleanup_task():
    crawler = (REPO_ROOT / ".github" / "workflows" / "crawler.yml").read_text(encoding="utf-8")
    assert "timeout-minutes:" in crawler
    assert '.name == "trigger-batch" and .conclusion == "success"' in crawler
    assert '--max-time 15' in crawler and '|| echo "000"' in crawler

    db_cleanup = (REPO_ROOT / ".github" / "workflows" / "db-cleanup.yml").read_text(encoding="utf-8")
    assert "cron: '30 4 * * *'" not in db_cleanup
    assert "timeout-minutes:" in db_cleanup
    assert '--max-time 15' in db_cleanup and '|| echo "000"' in db_cleanup

    for wf in ("daily-calc.yml", "weekly-calc.yml", "sync-brawler-catalog.yml"):
        text = (REPO_ROOT / ".github" / "workflows" / wf).read_text(encoding="utf-8")
        assert "timeout-minutes:" in text
        # GitHub rejects the whole workflow file when an `if:` condition reads secrets.*
        assert not any(line.strip().startswith("if:") and "secrets." in line for line in text.splitlines()), wf

    # cleanup_task: after == 0 with batch_deleted == 0 (another worker finished) succeeds
    db = Mock()
    counts = iter([SimpleNamespace(count=10), SimpleNamespace(count=0)])
    db.table.return_value.select.return_value.lt.return_value.execute.side_effect = lambda: next(counts)
    db.rpc.return_value.execute.return_value = SimpleNamespace(data=0)
    res = cleanup_task._delete_expired_battles(db, "2026-10-01T00:00:00+00:00")
    assert res == {"deleted_count": 0, "remaining_expired": 0}


def test_issue_14_and_15_hardening_migration_contents():
    sql = (REPO_ROOT / "supabase" / "migrations" / "20261206063632_harden_rls_cleanup_and_rpc_safety.sql").read_text(encoding="utf-8")
    assert 'ALTER POLICY "Allow public read access on dynamic_synergies" ON public.dynamic_synergies TO service_role' in sql
    assert "REVOKE ALL ON public.dynamic_synergies FROM PUBLIC, anon, authenticated;" in sql
    assert "pg_advisory_xact_lock(806331003)" in sql
    assert "WHERE player_tag = p_tag AND token_hash = p_token_hash AND enabled" in sql
    assert "timeout_milliseconds := 50000" in sql
    assert "AT TIME ZONE 'UTC'" in sql
    assert "WHERE match_day IS NOT NULL" in sql


# --- Issue #17: daily_calc empty guard, None arrays, mirror exclusion, crawler window, rate limit, history_cache ---

def test_issue_17_daily_calc_guards_and_null_and_mirror_exclusion(monkeypatch):
    monkeypatch.setattr(daily_calc, "fetch_recent_matches", lambda db: pd.DataFrame())
    db = Mock()
    with pytest.raises(RuntimeError, match="Refusing to publish empty analytics snapshot"):
        daily_calc.run_daily_calculation(db)
    db.rpc.assert_not_called()

    df = pd.DataFrame([
        {
            "match_id": "m1", "battle_uid": "u1", "player_tag": "2PP",
            "match_at": datetime.now(timezone.utc).isoformat(),
            "mode": "brawlBall", "map_id": "Center Stage", "match_type": "ranked",
            "result": "victory", "hero_used": "colt",
            "opponents": None, "allies": None,
        },
        {
            "match_id": "m2", "battle_uid": "u2", "player_tag": "2PP",
            "match_at": datetime.now(timezone.utc).isoformat(),
            "mode": "brawlBall", "map_id": "Center Stage", "match_type": "ranked",
            "result": "victory", "hero_used": "colt",
            "opponents": ["colt", " shelly "], "allies": ["colt", " bull "],
        },
    ])
    counters = daily_calc.calc_dynamic_counters(df)
    assert all(row["char_a"] != row["char_b"] for row in counters)
    assert any(row["char_a"] == "colt" and row["char_b"] == "shelly" for row in counters)
    synergies = daily_calc.calc_dynamic_synergies(df)
    assert all(row["char_a"] != row["char_b"] for row in synergies)
    assert any(row["char_a"] == "colt" and row["char_b"] == "bull" for row in synergies)


def test_issue_17_crawler_filters_expired_battles_over_60_days(monkeypatch):
    now = datetime.now(timezone.utc).replace(microsecond=0)
    recent = (now - timedelta(days=2)).strftime("%Y%m%dT%H%M%S.000Z")
    expired = (now - timedelta(days=90)).strftime("%Y%m%dT%H%M%S.000Z")

    db = Mock()
    db.table.return_value.select.return_value.order.return_value.limit.return_value.execute.return_value.data = []
    monkeypatch.setattr(crawler_task, "get_db", lambda: db)
    monkeypatch.setattr(crawler_task, "select_anchor_tags", lambda database: {"2PP"})
    monkeypatch.setattr(crawler_task, "select_elite_refresh_tags", lambda database, excluded: [])
    monkeypatch.setattr(crawler_task, "get_player", AsyncMock(return_value={"tag": "#2PP", "name": "Test", "club": {}}))
    monkeypatch.setattr(crawler_task, "get_player_battlelog", AsyncMock(return_value={"items": [
        {"battleTime": expired, "event": {"mode": "brawlBall", "map": "Old Map"},
         "battle": {"type": "ranked", "result": "victory", "teams": [[{"tag": "#2PP", "brawler": {"name": "COLT"}}]]}},
        {"battleTime": recent, "event": {"mode": "brawlBall", "map": "New Map"},
         "battle": {"type": "ranked", "result": "victory", "teams": [[{"tag": "#2PP", "brawler": {"name": "COLT"}}]]}},
    ]}))

    result = asyncio.run(crawler_task.run_crawler_task(aggregate=False))
    assert result["battle_records_fetched"] == 1


def test_issue_17_auto_sync_stops_on_rate_limit_without_penalizing_players(monkeypatch):
    monkeypatch.setattr(player_auto_sync, "is_rate_limited", lambda: True)
    db = Mock()
    monkeypatch.setattr(player_auto_sync, "get_db", lambda: db)
    skipped = asyncio.run(player_auto_sync.run_auto_sync_task(timeout_seconds=5.0))
    assert skipped["status"] == "rate_limited"
    db.rpc.assert_not_called()

    monkeypatch.setattr(player_auto_sync, "is_rate_limited", lambda: False)
    db.rpc.return_value.execute.return_value = SimpleNamespace(data=[
        {"player_tag": "2PP", "lease_token": "lease-1", "error_runs": 0},
    ])
    monkeypatch.setattr(player_auto_sync, "_still_enabled", lambda _db, _job: True)
    monkeypatch.setattr(player_auto_sync, "get_player_battlelog", AsyncMock(side_effect=brawl_api.BrawlAPIRateLimited("429")))
    save_err = Mock()
    monkeypatch.setattr(player_auto_sync, "_save_error", save_err)

    res = asyncio.run(player_auto_sync.run_auto_sync_task(timeout_seconds=5.0))
    assert res["status"] == "rate_limited"
    save_err.assert_not_called()


def test_issue_17_history_cache_accepts_db_collation_order():
    cache = history_cache.HistoryCache(Path("dummy"), "secret", "proj", "match_id,match_at", page_size=2)
    pages = iter([
        SimpleNamespace(data=[{"match_id": "2PP_20261201"}, {"match_id": "2PP_20261202"}]),
        # Postgres en_US.UTF-8 can sort '2PP9_...' after '2PP_...' even though ord('_') > ord('9')
        SimpleNamespace(data=[{"match_id": "2PP9_20261201"}]),
    ])
    client_mock = Mock()
    query_mock = Mock()
    query_mock.gte.return_value = query_mock
    query_mock.lt.return_value = query_mock
    query_mock.order.return_value = query_mock
    query_mock.limit.return_value = query_mock
    query_mock.gt.return_value = query_mock
    query_mock.execute.side_effect = lambda: next(pages)
    client_mock.table.return_value.select.return_value = query_mock

    rows = cache._read_day(client_mock, "2026-12-01")
    assert len(rows) == 3


# --- Issue #19: recommender, statistics, player_analysis, brawler_pages ---

def test_issue_19_statistics_nan_guards_and_battle_identity_and_recommender(monkeypatch):
    th = statistics.dynamic_tier_thresholds([60.0, 60.0, float("nan"), float("inf")])
    assert all(math.isfinite(score) for score, _ in th)
    assert statistics.assign_tier(float("nan"), th) == "N/A"
    assert statistics.wilson_interval(float("nan"), 10) == (0.0, 1.0)
    low, high = statistics.wilson_interval(10, 10)
    assert 0.0 <= low <= high <= 1.0

    # players=None must not crash; O->0 and whitespace must normalize identically
    assert statistics.battle_identity({"battleTime": "20261201T000000Z", "battle": {"players": None}}) is None
    b1 = {"battleTime": "20261201T000000Z", "event": {"map": "M"},
          "battle": {"type": "ranked", "teams": [[{"tag": " #O2P ", "brawler": {"name": None}}]]}}
    b2 = {"battleTime": "20261201T000000Z", "event": {"map": "M"},
          "battle": {"type": "ranked", "teams": [[{"tag": "#02P", "brawler": {"name": ""}}]]}}
    assert statistics.battle_identity(b1) == statistics.battle_identity(b2)

    # recommender: normalized mode lookup + duplicate/empty opponent dedup + None matchups/synergies
    monkeypatch.setattr(meta, "get_tier_list", lambda **kw: (
        {"characters": {"Mr. P": {"score": 55.0, "matchups": None, "synergies": None, "sample_sufficient": True}}}
        if kw.get("sub_type") == "map"
        else {"characters": {"mrp": {"score": 65.0}}}
    ))
    recs = recommender.recommend_picks("Map", "brawlBall", ["", "colt", "COLT"], ["bull", "BULL"], 1, True)
    assert len(recs) == 1
    assert "Mode:65.0" in recs[0]["reason"]


def test_issue_19_player_analysis_first_page_exact_count_and_strengths_scale():
    now = datetime(2026, 12, 1, 12, tzinfo=timezone.utc)
    db = Mock()
    select_calls = []

    def fake_select(*args, **kwargs):
        select_calls.append(kwargs.get("count"))
        q = Mock()
        q.eq.return_value.in_.return_value.gte.return_value.lte.return_value.order.return_value.order.return_value.range.return_value.execute.return_value = (
            SimpleNamespace(data=[{"match_id": str(i)} for i in range(1000)], count=1001)
            if len(select_calls) == 1
            else SimpleNamespace(data=[{"match_id": "1000"}], count=None)
        )
        return q

    db.table.return_value.select.side_effect = fake_select
    player_analysis.invalidate_player_analysis("#O2P")
    rows, truncated = player_analysis.fetch_player_history(db, "#O2P", now)
    assert len(rows) == 1001 and not truncated
    assert select_calls == ["exact", None]
    player_analysis.invalidate_player_analysis("02P")


def test_issue_19_brawler_pages_does_not_hang_on_base_exception(monkeypatch):
    brawler_pages.clear_cache()
    monkeypatch.setattr(meta, "get_db", lambda: None)
    monkeypatch.setattr(meta, "_get_cached_macro_data", lambda db: [{"character_id": "colt"}])
    monkeypatch.setattr(meta, "get_tier_list", lambda **kw: (_ for _ in ()).throw(KeyboardInterrupt("stop")))
    with pytest.raises(KeyboardInterrupt):
        brawler_pages.snapshot()
    assert brawler_pages._pending == {}
    assert brawler_pages._tier_pending == {}
