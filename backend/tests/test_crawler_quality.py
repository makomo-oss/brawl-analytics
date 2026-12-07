"""Regression tests for crawler 404 tracking, 429 fast-stop, quotas, and season-reset seeds."""
import asyncio
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import httpx
import pytest

from app import config
from app.services import brawl_api
from app.tasks import crawler_task

REPO_ROOT = Path(__file__).resolve().parents[2]


def _recent_battle_item(player_tag: str, opponent_tag: str = "#OPP1", match_type: str = "soloRanked") -> dict:
    ts = (datetime.now(timezone.utc) - timedelta(hours=1)).replace(microsecond=0)
    return {
        "battleTime": ts.strftime("%Y%m%dT%H%M%S.000Z"),
        "event": {"mode": "brawlBall", "map": "Backyard Bowl"},
        "battle": {
            "type": match_type,
            "result": "victory",
            "teams": [
                [{"tag": f"#{player_tag}", "brawler": {"name": "COLT"}}],
                [{"tag": opponent_tag, "brawler": {"name": "SHELLY"}}],
            ],
        },
    }


def _mock_db():
    db = Mock()
    db.table.return_value.select.return_value.in_.return_value.execute.return_value.data = []
    db.table.return_value.select.return_value.execute.return_value.count = 0
    db.rpc.return_value.execute.return_value = SimpleNamespace(data=1)
    return db


def test_crawler_marks_404_players_not_found_and_ignores_transient_errors(monkeypatch):
    db = _mock_db()
    monkeypatch.setattr(crawler_task, "get_db", lambda: db)
    monkeypatch.setattr(crawler_task, "REQUEST_PACING_SECONDS", 0.0)
    monkeypatch.setattr(crawler_task, "select_anchor_tags", lambda _db: {"ALIVE1", "DEAD01", "ERR500", "MISMATCH"})
    monkeypatch.setattr(crawler_task, "select_elite_refresh_tags", lambda _db, _ex: [])

    async def fake_get_player(tag):
        if tag == "DEAD01":
            raise ValueError("Player not found")
        if tag == "ERR500":
            raise brawl_api.BrawlAPIError("Brawl API returned HTTP 503")
        if tag == "MISMATCH":
            return {"tag": "#OTHER", "name": "Mismatch", "club": {}}
        return {"tag": f"#{tag}", "name": f"Player {tag}", "rankedRank": 16, "club": {}}

    async def fake_battlelog(tag):
        return {"items": [_recent_battle_item(tag, opponent_tag="#DEAD02")]}

    monkeypatch.setattr(crawler_task, "get_player", fake_get_player)
    monkeypatch.setattr(crawler_task, "get_player_battlelog", fake_battlelog)

    result = asyncio.run(crawler_task.run_crawler_task(aggregate=False))

    db.rpc.assert_any_call("mark_crawler_players_not_found", {"p_tags": ["DEAD01"]})
    assert result["not_found_marked"] == 1
    assert result["rate_limited"] is False


def test_crawler_persists_not_found_even_when_all_seeds_404(monkeypatch):
    db = _mock_db()
    monkeypatch.setattr(crawler_task, "get_db", lambda: db)
    monkeypatch.setattr(crawler_task, "REQUEST_PACING_SECONDS", 0.0)
    monkeypatch.setattr(crawler_task, "select_anchor_tags", lambda _db: {"DEADO1", "DEAD02"})
    monkeypatch.setattr(crawler_task, "select_elite_refresh_tags", lambda _db, _ex: [])
    monkeypatch.setattr(crawler_task, "get_player", AsyncMock(side_effect=ValueError("Player not found")))

    with pytest.raises(RuntimeError, match="could not fetch any valid player profiles"):
        asyncio.run(crawler_task.run_crawler_task(aggregate=False))

    db.rpc.assert_any_call("mark_crawler_players_not_found", {"p_tags": ["DEAD01", "DEAD02"]})


def test_mark_players_not_found_degrades_gracefully_if_rpc_missing():
    db = Mock()
    db.rpc.return_value.execute.side_effect = RuntimeError("function mark_crawler_players_not_found does not exist")

    marked = asyncio.run(crawler_task.mark_players_not_found(db, {"#abc0", "ABC0"}))
    assert marked == 0
    db.rpc.assert_called_once_with("mark_crawler_players_not_found", {"p_tags": ["ABC0"]})


def test_crawler_aborts_immediately_when_already_rate_limited(monkeypatch):
    db = _mock_db()
    monkeypatch.setattr(crawler_task, "get_db", lambda: db)
    monkeypatch.setattr(crawler_task, "is_rate_limited", lambda: True)

    with pytest.raises(brawl_api.BrawlAPIRateLimited):
        asyncio.run(crawler_task.run_crawler_task(aggregate=False))

    db.rpc.assert_not_called()


def test_crawler_stops_remaining_phases_on_429_and_saves_partial_progress(monkeypatch):
    db = _mock_db()
    monkeypatch.setattr(crawler_task, "get_db", lambda: db)
    monkeypatch.setattr(crawler_task, "REQUEST_PACING_SECONDS", 0.0)
    monkeypatch.setattr(crawler_task, "is_rate_limited", lambda: False)
    monkeypatch.setattr(crawler_task, "select_anchor_tags", lambda _db: {"AAA1", "BBB2"})
    monkeypatch.setattr(crawler_task, "select_elite_refresh_tags", lambda _db, _ex: [])

    async def fake_get_player(tag):
        if tag == "AAA1":
            return {"tag": "#AAA1", "name": "Alpha", "rankedRank": 16, "club": {"tag": "#CLUB1"}}
        raise brawl_api.BrawlAPIRateLimited("429")

    async def fake_battlelog(tag):
        return {"items": [_recent_battle_item(tag, opponent_tag="#OPP9")]}

    club_mock = AsyncMock()
    monkeypatch.setattr(crawler_task, "get_player", fake_get_player)
    monkeypatch.setattr(crawler_task, "get_player_battlelog", fake_battlelog)
    monkeypatch.setattr(crawler_task, "get_club", club_mock)

    result = asyncio.run(crawler_task.run_crawler_task(aggregate=False))

    assert result["rate_limited"] is True
    assert result["players_fetched"] == 1
    assert result["battle_records_fetched"] == 1
    assert result["clubs_fetched"] == 0
    club_mock.assert_not_awaited()


def test_crawler_raises_rate_limited_when_429_blocks_all_fetches(monkeypatch):
    db = _mock_db()
    monkeypatch.setattr(crawler_task, "get_db", lambda: db)
    monkeypatch.setattr(crawler_task, "REQUEST_PACING_SECONDS", 0.0)
    monkeypatch.setattr(crawler_task, "is_rate_limited", lambda: False)
    monkeypatch.setattr(crawler_task, "select_anchor_tags", lambda _db: {"AAA1"})
    monkeypatch.setattr(crawler_task, "select_elite_refresh_tags", lambda _db, _ex: [])
    monkeypatch.setattr(crawler_task, "get_player", AsyncMock(side_effect=brawl_api.BrawlAPIRateLimited("429")))

    with pytest.raises(brawl_api.BrawlAPIRateLimited):
        asyncio.run(crawler_task.run_crawler_task(aggregate=False))


def test_select_encountered_tags_exact_quotas_and_season_reset_fallback(monkeypatch):
    db = Mock()
    rows = (
        [{"player_tag": f"H{i}", "rank": "15", "highest_rank": "15", "status": "verified"} for i in range(5)]
        + [{"player_tag": "SEAS0N1", "rank": "5", "highest_rank": "16", "status": "verified"}]
        + [{"player_tag": "BAD1", "rank": "19", "highest_rank": "19", "status": "not_found"}]
    )
    db.table.return_value.select.return_value.in_.return_value.execute.return_value.data = rows
    monkeypatch.setattr(crawler_task.random, "shuffle", lambda candidates: candidates.sort())

    ranked_new = {f"R{i}" for i in range(6)}
    unreg = {f"U{i}" for i in range(6)}
    high = {f"H{i}" for i in range(5)} | {"SEAS0N1"}
    all_tags = ranked_new | unreg | high | {"BAD1"}

    assert crawler_task.select_encountered_tags(db, all_tags, limit=0, ranked_tags=ranked_new) == []

    selected = crawler_task.select_encountered_tags(db, all_tags, limit=10, ranked_tags=ranked_new)
    assert len(selected) == 10
    assert "BAD1" not in selected
    assert sum(tag in ranked_new for tag in selected) == 4
    assert sum(tag in high for tag in selected) == 3
    assert sum(tag in unreg for tag in selected) == 3

    # Verify highest_ranked_rank >= 13 is treated as high_ranked when current rank reset below 13.
    season_only = crawler_task.select_encountered_tags(
        db, {"SEAS0N1", "U0", "BAD1"}, limit=2, ranked_tags=set()
    )
    assert season_only == ["SEAS0N1", "U0"]


def test_fetch_ranking_seed_tags_and_api_validation(monkeypatch):
    # Invalid country codes are rejected before any HTTP call.
    with pytest.raises(ValueError, match="Invalid ranking country code"):
        asyncio.run(brawl_api.get_player_rankings("../global"))

    # Skips external fetch under mock token.
    monkeypatch.setattr(config, "BRAWL_API_TOKEN", "mock_token_for_tests")
    rankings_mock = AsyncMock()
    monkeypatch.setattr(crawler_task, "get_player_rankings", rankings_mock)
    assert asyncio.run(crawler_task.fetch_ranking_seed_tags()) == set()
    rankings_mock.assert_not_awaited()

    # With a real token, tolerates one failing country and normalizes tags from the other.
    monkeypatch.setattr(config, "BRAWL_API_TOKEN", "real-token")
    monkeypatch.setattr(crawler_task, "is_rate_limited", lambda: False)

    async def fake_rankings(country, limit=20):
        if country == "global":
            raise brawl_api.BrawlAPIError("503")
        return {"items": [{"tag": "#top01"}, {"tag": "#TOPO2"}, {"tag": "#TOP03"}, {"tag": "#TOP04"}]}

    monkeypatch.setattr(crawler_task, "get_player_rankings", fake_rankings)
    seeds = asyncio.run(crawler_task.fetch_ranking_seed_tags())
    assert len(seeds) == crawler_task.RANKING_SEED_PER_COUNTRY
    assert seeds.issubset({"T0P01", "T0P02", "T0P03", "T0P04"})


def test_upsert_batches_retries_transient_503_but_fails_fast_on_sql_error(monkeypatch):
    monkeypatch.setattr(crawler_task.asyncio, "sleep", AsyncMock())

    class TransientAPIError(Exception):
        code = "503"

    class ValidationError(Exception):
        code = "23502"

    db_retry = Mock()
    db_retry.table.return_value.upsert.return_value.execute.side_effect = [
        TransientAPIError("Bad Gateway"),
        SimpleNamespace(data=None),
    ]
    asyncio.run(crawler_task.upsert_batches(db_retry, "players", [{"player_tag": "ABC"}], 10))
    assert db_retry.table.return_value.upsert.return_value.execute.call_count == 2
    crawler_task.asyncio.sleep.assert_awaited_once_with(0.5)

    crawler_task.asyncio.sleep.reset_mock()
    db_sql_err = Mock()
    db_sql_err.table.return_value.upsert.return_value.execute.side_effect = ValidationError("null value")
    with pytest.raises(ValidationError):
        asyncio.run(crawler_task.upsert_batches(db_sql_err, "players", [{"player_tag": "ABC"}], 10))
    assert db_sql_err.table.return_value.upsert.return_value.execute.call_count == 1
    crawler_task.asyncio.sleep.assert_not_awaited()


def test_crawler_resilience_migration_contract():
    sql = (
        REPO_ROOT
        / "supabase"
        / "migrations"
        / "20261208001000_crawler_not_found_and_season_resilience.sql"
    ).read_text(encoding="utf-8")

    assert "idx_players_crawler_verified_highest_elite_updated" in sql
    assert "CREATE OR REPLACE FUNCTION public.mark_crawler_players_not_found" in sql
    assert "GRANT EXECUTE ON FUNCTION public.mark_crawler_players_not_found(text[]) TO service_role;" in sql
    assert "highest_ranked_rank" in sql
    assert "SET search_path = ''" in sql
    assert "NOTIFY pgrst, 'reload schema';" in sql
