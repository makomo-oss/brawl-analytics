import asyncio
import logging
import random
import httpx
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Callable
from app import config
from app.database import get_db
from app.services.player_profiles import profile_record
from app.services.battle_records import (clean_tag as normalize_tag,
                                         deduplicate_battle_records, parse_battlelog,
                                         ranked_encountered_tags)
from app.services.brawl_api import (BrawlAPIRateLimited, get_player_battlelog, get_player,
                                    get_player_rankings, get_club_members, get_club,
                                    is_rate_limited)

logger = logging.getLogger(__name__)
ANCHOR_LIMIT = 10
ELITE_REFRESH_LIMIT = 50
DISCOVERED_LIMIT = 100
RANKING_SEED_COUNTRIES = ("global", "JP")
RANKING_FETCH_LIMIT = 30
RANKING_SEED_PER_COUNTRY = 3
REQUEST_PACING_SECONDS = 0.05
PLAYER_WRITE_BATCH = 10
MATCH_WRITE_BATCH = 100
NOT_FOUND_WRITE_BATCH = 50
WRITE_ATTEMPTS = 3
_TRANSIENT_HTTP_STATUSES = frozenset({502, 503, 504})
_TRANSIENT_ERROR_CODES = frozenset({"502", "503", "504", 502, 503, 504})


def _is_transient_write_error(exc: BaseException) -> bool:
    if isinstance(exc, httpx.TransportError):
        return True
    if isinstance(exc, httpx.HTTPStatusError):
        return exc.response.status_code in _TRANSIENT_HTTP_STATUSES
    return getattr(exc, "code", None) in _TRANSIENT_ERROR_CODES


def _parse_int(value) -> int:
    raw = str(value or "").strip()
    return int(raw) if raw.isdigit() else 0


def _is_elite_profile(profile: dict | None) -> bool:
    if not isinstance(profile, dict):
        return False
    return (_parse_int(profile.get("rank")) >= 13
            or _parse_int(profile.get("highest_rank")) >= 13)


async def upsert_batches(db, table: str, records: list[dict], batch_size: int):
    """Bound write payloads and avoid decoding copies of profiles we already hold."""
    for offset in range(0, len(records), batch_size):
        batch = records[offset:offset + batch_size]
        # A transport/gateway failure can happen after the database committed the write.
        # Replaying this same upsert is safe because record primary keys are stable.
        for attempt in range(WRITE_ATTEMPTS):
            try:
                await asyncio.to_thread(
                    lambda: db.table(table).upsert(batch, returning="minimal").execute())
                break
            except Exception as exc:
                if not _is_transient_write_error(exc) or attempt == WRITE_ATTEMPTS - 1:
                    raise
                logger.warning("Retrying %s write batch after a transient failure (%s/%s)",
                               table, attempt + 1, WRITE_ATTEMPTS)
                await asyncio.sleep(0.5 * 2 ** attempt)


async def mark_players_not_found(db, tags: set[str]) -> int:
    """Mark existing players returning HTTP 404 so they stop occupying refresh slots."""
    normalized = sorted({_normalize_tag(tag) for tag in (tags or set()) if _normalize_tag(tag)})
    if not normalized:
        return 0
    total_marked = 0
    for offset in range(0, len(normalized), NOT_FOUND_WRITE_BATCH):
        batch = normalized[offset:offset + NOT_FOUND_WRITE_BATCH]
        for attempt in range(WRITE_ATTEMPTS):
            try:
                response = await asyncio.to_thread(
                    lambda b=batch: db.rpc("mark_crawler_players_not_found", {"p_tags": b}).execute()
                )
                marked = getattr(response, "data", None)
                if isinstance(marked, int):
                    total_marked += marked
                break
            except Exception as exc:
                if _is_transient_write_error(exc) and attempt < WRITE_ATTEMPTS - 1:
                    logger.warning("Retrying not_found update batch after a transient failure (%s/%s)",
                                   attempt + 1, WRITE_ATTEMPTS)
                    await asyncio.sleep(0.5 * 2 ** attempt)
                    continue
                logger.warning("Could not mark 404 players as not_found: %s", type(exc).__name__)
                return total_marked
    return total_marked


async def fetch_ranking_seed_tags(rate_limited: asyncio.Event | None = None) -> set[str]:
    """Sample a small set of external seeds from official leaderboards (best-effort)."""
    token = config.BRAWL_API_TOKEN
    if not token or token == "mock_token_for_tests":
        return set()
    seeds: set[str] = set()
    for country in RANKING_SEED_COUNTRIES:
        if (rate_limited is not None and rate_limited.is_set()) or is_rate_limited():
            if rate_limited is not None:
                rate_limited.set()
            break
        try:
            payload = await get_player_rankings(country, limit=RANKING_FETCH_LIMIT)
            candidates = list({
                _normalize_tag(item.get("tag"))
                for item in (payload.get("items") or [])
                if isinstance(item, dict) and _normalize_tag(item.get("tag"))
            })
            if len(candidates) > RANKING_SEED_PER_COUNTRY:
                candidates = random.sample(candidates, RANKING_SEED_PER_COUNTRY)
            seeds.update(candidates)
        except BrawlAPIRateLimited:
            if rate_limited is not None:
                rate_limited.set()
            logger.warning("Stopped external ranking seed fetch due to Brawl API rate limit")
            break
        except Exception as exc:
            logger.warning("Could not fetch %s ranking seeds: %s", country, type(exc).__name__)
    return seeds

def _normalize_tag(value) -> str:
    return normalize_tag(value)


def deduplicate_records(records: list[dict], key_field: str) -> list[dict]:
    """Keep one record per primary key within a single PostgreSQL ON CONFLICT batch."""
    unique: dict[str, dict] = {}
    for record in records:
        key = _normalize_tag(record.get(key_field))
        if not key:
            continue
        unique[key] = record
    return list(unique.values())


def select_anchor_tags(db) -> set[str]:
    """Seed Ranked discovery from recently verified Elite+ profiles via bounded RPC."""
    rows = db.rpc("select_crawler_anchor_tags", {"p_limit": ANCHOR_LIMIT}).execute().data or []
    anchors = set()
    for row in rows:
        raw_tag = row.get("player_tag") if isinstance(row, dict) else row
        tag = _normalize_tag(raw_tag)
        if tag:
            anchors.add(tag)
    if not anchors:
        raise RuntimeError("Crawler has no verified player anchors")
    return anchors


def select_elite_refresh_tags(db, excluded: set[str]) -> list[str]:
    """Rotate older Elite+ profiles so their recent Ranked logs are not lost."""
    excluded_tags = {_normalize_tag(tag) for tag in (excluded or set()) if _normalize_tag(tag)}
    rows = db.rpc("select_crawler_elite_refresh_tags", {
        "p_excluded": sorted(excluded_tags),
        "p_limit": ELITE_REFRESH_LIMIT,
    }).execute().data or []
    selected = []
    seen = set()
    for row in rows:
        raw_tag = row.get("player_tag") if isinstance(row, dict) else row
        tag = _normalize_tag(raw_tag)
        if not tag or tag in excluded_tags or tag in seen:
            continue
        seen.add(tag)
        selected.append(tag)
        if len(selected) == ELITE_REFRESH_LIMIT:
            break
    return selected


def raw_history_count(db) -> int | None:
    try:
        response = db.table("match_raw_history").select("match_id", count="exact", head=True).execute()
        return int(response.count)
    except Exception as exc:
        logger.warning("Could not count raw battles: %s", exc)
        return None


def select_encountered_tags(db, tags: set[str], limit: int = DISCOVERED_LIMIT,
                            ranked_tags: set[str] | None = None) -> list[str]:
    """Prioritize Elite+ and players encountered in Ranked, retaining exploration."""
    if limit <= 0:
        return []
    candidates = list({_normalize_tag(tag) for tag in (tags or set()) if _normalize_tag(tag)})
    random.shuffle(candidates)
    ranked_tags = {_normalize_tag(tag) for tag in (ranked_tags or set()) if _normalize_tag(tag)}

    # Inspect a bounded random pool so large clubs do not create unbounded DB work.
    pool = ([tag for tag in candidates if tag in ranked_tags] +
            [tag for tag in candidates if tag not in ranked_tags])[:max(400, limit * 4)]
    known = {}
    try:
        for offset in range(0, len(pool), 100):
            response = (db.table("players")
                        .select(
                            "player_tag,"
                            "rank:unlocked_characters->>ranked_rank,"
                            "highest_rank:unlocked_characters->>highest_ranked_rank,"
                            "status:unlocked_characters->>profile_status"
                        )
                        .in_("player_tag", pool[offset:offset + 100]).execute())
            known.update({_normalize_tag(row["player_tag"]): row for row in (response.data or [])})
    except Exception as exc:
        logger.warning("Could not prioritize discovered players: %s", exc)
        return candidates[:limit]

    high_ranked = []
    ranked_unregistered = []
    unregistered = []
    remaining = []
    for tag in pool:
        profile = known.get(tag)
        if profile is None:
            (ranked_unregistered if tag in ranked_tags else unregistered).append(tag)
        elif profile.get("status") == "not_found":
            continue
        elif profile.get("status") == "verified" and _is_elite_profile(profile):
            high_ranked.append(tag)
        else:
            remaining.append(tag)

    # Partition quotas cleanly so the three priority buckets sum to limit (40% / 30% / 30%).
    ranked_quota = max(1, (limit * 2) // 5)
    rest_quota = max(0, limit - ranked_quota)
    high_quota = (rest_quota + 1) // 2
    unregistered_quota = rest_quota - high_quota

    selected = (
        ranked_unregistered[:ranked_quota]
        + high_ranked[:high_quota]
        + unregistered[:unregistered_quota]
    )
    selected_set = set(selected)
    for tag in ranked_unregistered + high_ranked + unregistered + remaining:
        if len(selected) >= limit:
            break
        if tag not in selected_set:
            selected.append(tag)
            selected_set.add(tag)
    if len(selected) < limit:
        pool_set = set(pool)
        for tag in candidates:
            if len(selected) >= limit:
                break
            if tag not in selected_set and tag not in pool_set:
                selected.append(tag)
                selected_set.add(tag)
    return selected[:limit]

async def run_crawler_task(report_stage: Callable[[str], None] | None = None, aggregate: bool = True):
    """
    バックグラウンドで実行される高度なデータクローラータスク
    1. Supabaseから対象プレイヤーのタグ一覧を取得（＋外部ランキングから少数シード補完）
    2. 並列でBrawl APIからプレイヤー情報とバトルログを取得（429時は即時停止、404はnot_found記録）
    3. 所属クラブから新メンバーを抽出（芋づる式クローリング）
    4. プレイヤー情報とバトル履歴をSupabaseへBulk Upsert
    """
    logger.info("Starting advanced background crawler task...")
    if is_rate_limited():
        raise BrawlAPIRateLimited("Brawl API is currently rate limited")
    report = report_stage or (lambda stage: None)
    report("fetching_players")
    db = get_db()
    initial_raw_count = await asyncio.to_thread(raw_history_count, db)

    rate_limited = asyncio.Event()
    not_found_tags: set[str] = set()

    # Rotate verified Elite+ players without sweeping every saved profile.
    base_player_tags = await asyncio.to_thread(select_anchor_tags, db)
    elite_refresh_tags = await asyncio.to_thread(select_elite_refresh_tags, db, base_player_tags)
    ranking_seed_tags = await fetch_ranking_seed_tags(rate_limited)
    seed_tags = {
        _normalize_tag(tag)
        for tag in (set(base_player_tags) | set(elite_refresh_tags) | set(ranking_seed_tags))
        if _normalize_tag(tag)
    }
    logger.info(
        "Crawler seeds: anchors=%s, Elite+ refresh=%s, ranking=%s",
        len(base_player_tags),
        len(elite_refresh_tags),
        len(ranking_seed_tags),
    )

    semaphore = asyncio.Semaphore(5)

    upsert_players = []
    upsert_matches = []
    found_clubs = set()

    async def fetch_player_and_matches(tag: str):
        clean_tag = _normalize_tag(tag)
        if not clean_tag or rate_limited.is_set() or is_rate_limited():
            if is_rate_limited():
                rate_limited.set()
            return None, [], None, set(), set(), False

        async with semaphore:
            if rate_limited.is_set() or is_rate_limited():
                rate_limited.set()
                return None, [], None, set(), set(), False
            try:
                # 1. プレイヤー情報の取得
                player_info = await get_player(clean_tag)

                player_data = profile_record(clean_tag, player_info, include_brawlers=False)

                raw_club_tag = (player_info.get("club") or {}).get("tag")
                club_tag = _normalize_tag(raw_club_tag) or None

                # 2. バトルログの取得。ダッシュボード同期と同じ変換規則を使う。
                battle_log_data = []
                encountered_players = set()
                ranked_players = set()
                if not rate_limited.is_set() and not is_rate_limited():
                    try:
                        logs = await get_player_battlelog(clean_tag)
                        items = logs.get("items") or []
                        battle_log_data, encountered_players = parse_battlelog(clean_tag, items)
                        ranked_players = ranked_encountered_tags(items)
                    except BrawlAPIRateLimited:
                        if not rate_limited.is_set():
                            logger.warning("Crawler paused remaining fetches due to Brawl API 429 rate limit")
                        rate_limited.set()
                    except Exception as e:
                        logger.warning("Failed to fetch player battlelog: %s", type(e).__name__)

                if REQUEST_PACING_SECONDS > 0 and not rate_limited.is_set():
                    await asyncio.sleep(REQUEST_PACING_SECONDS)
                return player_data, battle_log_data, club_tag, encountered_players, ranked_players, False
            except BrawlAPIRateLimited:
                if not rate_limited.is_set():
                    logger.warning("Crawler paused remaining fetches due to Brawl API 429 rate limit")
                rate_limited.set()
                return None, [], None, set(), set(), False
            except ValueError as e:
                if str(e) == "Player not found":
                    return None, [], None, set(), set(), True
                logger.warning("Failed to parse player profile: %s", type(e).__name__)
                return None, [], None, set(), set(), False
            except Exception as e:
                logger.warning("Failed to fetch player profile: %s", type(e).__name__)
                return None, [], None, set(), set(), False

    # フェーズ1: 既存プレイヤーのデータと所属クラブを取得
    seed_tag_list = sorted(seed_tags)
    tasks = [fetch_player_and_matches(tag) for tag in seed_tag_list]
    results = await asyncio.gather(*tasks)

    encountered_in_battles = set()
    ranked_encounters = set()

    for tag, (p_data, m_data, c_tag, e_players, r_players, is_not_found) in zip(seed_tag_list, results):
        if is_not_found:
            not_found_tags.add(tag)
            continue
        if p_data:
            upsert_players.append(p_data)
        if m_data:
            upsert_matches.extend(m_data)
        if c_tag:
            found_clubs.add(c_tag)
        if e_players:
            encountered_in_battles.update(e_players)
        if p_data:
            chars = p_data["unlocked_characters"]
            if (_parse_int(chars.get("ranked_rank")) >= 13
                    or _parse_int(chars.get("highest_ranked_rank")) >= 13):
                ranked_encounters.update(r_players)
    # Encounter sets are only needed for seed discovery; release each result
    # container before collecting the next phase and serializing write payloads.
    del results

    # フェーズ2: クラブから新メンバーを抽出 & クラブ情報を保存 (芋づる式クローリング制限：最大10クラブ)
    new_player_tags = set()
    upsert_clubs = []
    clubs_to_crawl = list(found_clubs)[:10]

    async def fetch_club_details_task(ctag):
        normalized_ctag = _normalize_tag(ctag)
        if not normalized_ctag or rate_limited.is_set() or is_rate_limited():
            if is_rate_limited():
                rate_limited.set()
            return None, []
        async with semaphore:
            if rate_limited.is_set() or is_rate_limited():
                rate_limited.set()
                return None, []
            try:
                c_details = await get_club(normalized_ctag)
                clean_ctag = _normalize_tag(c_details.get("tag") or normalized_ctag)
                if not clean_ctag:
                    return None, []
                club_record = {
                    "club_tag": clean_ctag,
                    "name": c_details.get("name", "Unknown"),
                    "description": c_details.get("description", ""),
                    "trophies": c_details.get("trophies", 0),
                    "required_trophies": c_details.get("requiredTrophies", 0),
                    "badge_id": c_details.get("badgeId", 0),
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
                members = []
                if not rate_limited.is_set() and not is_rate_limited():
                    c_data = await get_club_members(clean_ctag)
                    members = [m.get("tag") for m in c_data.get("items", []) if m.get("tag")]
                if REQUEST_PACING_SECONDS > 0 and not rate_limited.is_set():
                    await asyncio.sleep(REQUEST_PACING_SECONDS)
                return club_record, members
            except BrawlAPIRateLimited:
                if not rate_limited.is_set():
                    logger.warning("Crawler paused club fetches due to Brawl API 429 rate limit")
                rate_limited.set()
                return None, []
            except Exception as e:
                logger.warning("Failed to fetch club details: %s", type(e).__name__)
                return None, []

    if clubs_to_crawl and not rate_limited.is_set() and not is_rate_limited():
        logger.info("Crawling %s clubs to find new players and store club details...", len(clubs_to_crawl))
        club_tasks = [fetch_club_details_task(ctag) for ctag in clubs_to_crawl]
        club_results = await asyncio.gather(*club_tasks)
        for club_rec, members in club_results:
            if club_rec:
                upsert_clubs.append(club_rec)
            for m in members:
                if m:
                    m_clean = _normalize_tag(m)
                    if m_clean and m_clean not in seed_tags:
                        new_player_tags.add(m_clean)

    # バトルで遭遇したプレイヤーも新規取得リストに加える（クラブ抽出と並行）
    for m_raw in encountered_in_battles:
        m_clean = _normalize_tag(m_raw)
        if m_clean and m_clean not in seed_tags:
            new_player_tags.add(m_clean)

    # フェーズ3: 対戦相手・クラブメンバーを取得（登録済みの再取得も許可）
    if new_player_tags and not rate_limited.is_set() and not is_rate_limited():
        logger.info("Found %s encountered players (from clubs & battles). Fetching their data...", len(new_player_tags))
        target_new_players = await asyncio.to_thread(
            select_encountered_tags, db, new_player_tags,
            DISCOVERED_LIMIT + ELITE_REFRESH_LIMIT - len(elite_refresh_tags), ranked_encounters)
        new_tasks = [fetch_player_and_matches(tag) for tag in target_new_players]
        new_results = await asyncio.gather(*new_tasks)

        for tag, (p_data, m_data, _, _, _, is_not_found) in zip(target_new_players, new_results):
            if is_not_found:
                not_found_tags.add(tag)
                continue
            if p_data:
                upsert_players.append(p_data)
            if m_data:
                upsert_matches.extend(m_data)
        del new_results

    # Different discovery paths can return the same player, club, or match.
    # Postgres rejects duplicate primary keys inside one ON CONFLICT upsert with SQLSTATE 21000.
    upsert_players = deduplicate_records(upsert_players, "player_tag")
    upsert_clubs = deduplicate_records(upsert_clubs, "club_tag")
    upsert_matches = deduplicate_battle_records(upsert_matches)
    fetched_player_tags = {p["player_tag"] for p in upsert_players}
    not_found_tags -= fetched_player_tags

    # Always persist 404 flags before checking fetched counts so dead seeds do not pin refresh slots.
    marked_not_found = 0
    if not_found_tags:
        marked_not_found = await mark_players_not_found(db, not_found_tags)
        logger.info("Marked %s/%s HTTP 404 players as not_found.", marked_not_found, len(not_found_tags))

    # Never re-insert battles already outside the 60-day analysis retention window.
    from app.algorithm.statistics import ANALYSIS_WINDOW_DAYS
    now_utc = datetime.now(timezone.utc)
    retention_cutoff = now_utc - timedelta(days=ANALYSIS_WINDOW_DAYS)
    future_limit = now_utc + timedelta(hours=1)
    filtered_matches = []
    for record in upsert_matches:
        try:
            match_at = datetime.fromisoformat(str(record["match_at"]).replace("Z", "+00:00"))
            if match_at.tzinfo is None:
                match_at = match_at.replace(tzinfo=timezone.utc)
            if retention_cutoff <= match_at <= future_limit:
                filtered_matches.append(record)
        except (KeyError, TypeError, ValueError):
            continue
    upsert_matches = filtered_matches

    if not upsert_players:
        if rate_limited.is_set():
            raise BrawlAPIRateLimited("Crawler stopped by Brawl API rate limit before fetching profiles")
        raise RuntimeError("Crawler could not fetch any valid player profiles")
    if not upsert_matches:
        if rate_limited.is_set():
            raise BrawlAPIRateLimited("Crawler stopped by Brawl API rate limit before fetching battles")
        raise RuntimeError("Crawler could not fetch any supported battle records")

    report("saving_players")

    # 4. SupabaseへのBulk Upsert
    if upsert_players:
        try:
            logger.info("Bulk upserting %s players...", len(upsert_players))
            await upsert_batches(db, "players", upsert_players, PLAYER_WRITE_BATCH)
        except Exception as e:
            logger.error("Failed to upsert players: %s", e)
            raise

    if upsert_clubs:
        try:
            logger.info("Bulk upserting %s clubs...", len(upsert_clubs))
            await upsert_batches(db, "clubs", upsert_clubs, PLAYER_WRITE_BATCH)
        except Exception as e:
            logger.error("Failed to upsert clubs: %s", e)

    if upsert_matches:
        try:
            report("saving_matches")
            logger.info("Bulk upserting %s matches...", len(upsert_matches))
            await upsert_batches(db, "match_raw_history", upsert_matches, MATCH_WRITE_BATCH)
        except Exception:
            logger.exception("Failed to persist matches; aggregation cancelled")
            raise

    final_raw_count = await asyncio.to_thread(raw_history_count, db)
    new_raw_matches = (max(0, final_raw_count - initial_raw_count)
                       if initial_raw_count is not None and final_raw_count is not None else None)
    logger.info("Raw battle observations: total=%s, added_since_start=%s", final_raw_count, new_raw_matches)

    # GitHub Actions runs aggregation on its larger runner after this phase.
    # Direct CLI callers can still request the complete pipeline.
    calc_result = None
    if aggregate:
        try:
            report("aggregating")
            logger.info("Triggering automatic macro statistics and counter calculation...")
            from app.scripts.daily_calc import run_daily_calculation
            calc_result = await asyncio.to_thread(run_daily_calculation, db)
            logger.info("Automatic calculation completed: %s", calc_result)
        except Exception as calc_err:
            logger.error("Failed to run automatic macro calculations after crawl: %s", calc_err)
            raise

    logger.info("Crawler task completed successfully (rate_limited=%s).", rate_limited.is_set())
    fetched_types = Counter(record["match_type"] for record in upsert_matches)
    elite_tags = {profile["player_tag"] for profile in upsert_players
                  if int(profile["unlocked_characters"].get("ranked_rank") or 0) >= 13}
    elite_ranked = sum(record["player_tag"] in elite_tags and
                       record["match_type"] in ("soloRanked", "teamRanked")
                       for record in upsert_matches)
    return {
        "players_fetched": len(upsert_players),
        "battle_records_fetched": len(upsert_matches),
        "new_raw_matches": new_raw_matches,
        "raw_history_total": final_raw_count,
        "battle_records_by_type": dict(fetched_types),
        "elite_profiles_fetched": len(elite_tags),
        "elite_ranked_records_fetched": elite_ranked,
        "clubs_fetched": len(upsert_clubs),
        "not_found_marked": marked_not_found,
        "ranking_seeds_added": len(ranking_seed_tags),
        "rate_limited": rate_limited.is_set(),
        "aggregation": calc_result,
    }

