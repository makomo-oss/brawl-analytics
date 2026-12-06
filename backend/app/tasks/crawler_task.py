import asyncio
import logging
import random
import httpx
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Callable
from app.database import get_db
from app.services.player_profiles import profile_record
from app.services.battle_records import (clean_tag as normalize_tag,
                                         deduplicate_battle_records, parse_battlelog,
                                         ranked_encountered_tags)
from app.services.brawl_api import get_player_battlelog, get_player, get_club_members, get_club

logger = logging.getLogger(__name__)
ANCHOR_LIMIT = 10
ELITE_REFRESH_LIMIT = 50
DISCOVERED_LIMIT = 100
PLAYER_WRITE_BATCH = 10
MATCH_WRITE_BATCH = 100
WRITE_ATTEMPTS = 3


async def upsert_batches(db, table: str, records: list[dict], batch_size: int):
    """Bound write payloads and avoid decoding copies of profiles we already hold."""
    for offset in range(0, len(records), batch_size):
        batch = records[offset:offset + batch_size]
        # A transport failure can happen after the database committed the write.
        # Replaying this same upsert is safe because record primary keys are stable.
        for attempt in range(WRITE_ATTEMPTS):
            try:
                await asyncio.to_thread(
                    lambda: db.table(table).upsert(batch, returning="minimal").execute())
                break
            except httpx.TransportError:
                if attempt == WRITE_ATTEMPTS - 1:
                    raise
                logger.warning("Retrying %s write batch after a transport failure (%s/%s)",
                               table, attempt + 1, WRITE_ATTEMPTS)
                await asyncio.sleep(0.5 * 2 ** attempt)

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
                        .select("player_tag,rank:unlocked_characters->>ranked_rank,status:unlocked_characters->>profile_status")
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
        elif (profile.get("status") == "verified" and
              str(profile.get("rank") or "").isdigit() and int(profile["rank"]) >= 13):
            high_ranked.append(tag)
        else:
            remaining.append(tag)

    selected = (ranked_unregistered[:limit // 2] + high_ranked[:limit // 3] +
                unregistered[:limit // 3])
    selected.extend(tag for tag in ranked_unregistered + high_ranked + unregistered + remaining
                    if tag not in selected)
    selected.extend(tag for tag in candidates if tag not in selected and tag not in pool)
    return selected[:limit]

async def run_crawler_task(report_stage: Callable[[str], None] | None = None, aggregate: bool = True):
    """
    バックグラウンドで実行される高度なデータクローラータスク
    1. Supabaseから対象プレイヤーのタグ一覧を取得
    2. 並列でBrawl APIからプレイヤー情報とバトルログを取得
    3. 所属クラブから新メンバーを抽出（芋づる式クローリング）
    4. プレイヤー情報とバトル履歴をSupabaseへBulk Upsert
    """
    logger.info("Starting advanced background crawler task...")
    report = report_stage or (lambda stage: None)
    report("fetching_players")
    db = get_db()
    initial_raw_count = await asyncio.to_thread(raw_history_count, db)
    
    # Rotate verified Elite+ players without sweeping every saved profile.
    base_player_tags = await asyncio.to_thread(select_anchor_tags, db)
    elite_refresh_tags = await asyncio.to_thread(select_elite_refresh_tags, db, base_player_tags)
    seed_tags = {
        _normalize_tag(tag)
        for tag in (set(base_player_tags) | set(elite_refresh_tags))
        if _normalize_tag(tag)
    }
    logger.info("Crawler seeds: anchors=%s, Elite+ refresh=%s", len(base_player_tags),
                len(elite_refresh_tags))
    
    semaphore = asyncio.Semaphore(5)
    
    upsert_players = []
    upsert_matches = []
    found_clubs = set()

    async def fetch_player_and_matches(tag: str):
        clean_tag = _normalize_tag(tag)
        if not clean_tag:
            return None, [], None, set(), set()
        
        async with semaphore:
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
                try:
                    logs = await get_player_battlelog(clean_tag)
                    items = logs.get("items") or []
                    battle_log_data, encountered_players = parse_battlelog(clean_tag, items)
                    ranked_players = ranked_encountered_tags(items)
                except Exception as e:
                    logger.warning(f"Failed to fetch battlelog for {clean_tag}: {e}")

                return player_data, battle_log_data, club_tag, encountered_players, ranked_players
            except Exception as e:
                logger.warning(f"Failed to fetch data for player {clean_tag}: {e}")
                return None, [], None, set(), set()

    # フェーズ1: 既存プレイヤーのデータと所属クラブを取得
    tasks = [fetch_player_and_matches(tag) for tag in seed_tags]
    results = await asyncio.gather(*tasks)
    
    encountered_in_battles = set()
    ranked_encounters = set()
    
    for p_data, m_data, c_tag, e_players, r_players in results:
        if p_data:
            upsert_players.append(p_data)
        if m_data:
            upsert_matches.extend(m_data)
        if c_tag:
            found_clubs.add(c_tag)
        if e_players:
            encountered_in_battles.update(e_players)
        if p_data and int(p_data["unlocked_characters"].get("ranked_rank") or 0) >= 13:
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
        if not normalized_ctag:
            return None, []
        async with semaphore:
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
                c_data = await get_club_members(clean_ctag)
                members = [m.get("tag") for m in c_data.get("items", []) if m.get("tag")]
                return club_record, members
            except Exception as e:
                logger.warning(f"Failed to fetch club {normalized_ctag}: {e}")
                return None, []
                
    if clubs_to_crawl:
        logger.info(f"Crawling {len(clubs_to_crawl)} clubs to find new players and store club details...")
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
    if new_player_tags:
        logger.info(f"Found {len(new_player_tags)} encountered players (from clubs & battles). Fetching their data...")
        target_new_players = await asyncio.to_thread(
            select_encountered_tags, db, new_player_tags,
            DISCOVERED_LIMIT + ELITE_REFRESH_LIMIT - len(elite_refresh_tags), ranked_encounters)
        new_tasks = [fetch_player_and_matches(tag) for tag in target_new_players]
        new_results = await asyncio.gather(*new_tasks)
        
        for p_data, m_data, _, _, _ in new_results:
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
        raise RuntimeError("Crawler could not fetch any valid player profiles")
    if not upsert_matches:
        raise RuntimeError("Crawler could not fetch any supported battle records")

    report("saving_players")

    # 4. SupabaseへのBulk Upsert
    if upsert_players:
        try:
            logger.info(f"Bulk upserting {len(upsert_players)} players...")
            await upsert_batches(db, "players", upsert_players, PLAYER_WRITE_BATCH)
        except Exception as e:
            logger.error(f"Failed to upsert players: {e}")
            raise

    if upsert_clubs:
        try:
            logger.info(f"Bulk upserting {len(upsert_clubs)} clubs...")
            await upsert_batches(db, "clubs", upsert_clubs, PLAYER_WRITE_BATCH)
        except Exception as e:
            logger.error(f"Failed to upsert clubs: {e}")
            
    if upsert_matches:
        try:
            report("saving_matches")
            logger.info(f"Bulk upserting {len(upsert_matches)} matches...")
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
            logger.info(f"Automatic calculation completed: {calc_result}")
        except Exception as calc_err:
            logger.error(f"Failed to run automatic macro calculations after crawl: {calc_err}")
            raise
            
    logger.info("Crawler task completed successfully.")
    fetched_types = Counter(record["match_type"] for record in upsert_matches)
    elite_tags = {profile["player_tag"] for profile in upsert_players
                  if int(profile["unlocked_characters"].get("ranked_rank") or 0) >= 13}
    elite_ranked = sum(record["player_tag"] in elite_tags and
                       record["match_type"] in ("soloRanked", "teamRanked")
                       for record in upsert_matches)
    return {"players_fetched": len(upsert_players), "battle_records_fetched": len(upsert_matches),
            "new_raw_matches": new_raw_matches, "raw_history_total": final_raw_count,
            "battle_records_by_type": dict(fetched_types),
            "elite_profiles_fetched": len(elite_tags),
            "elite_ranked_records_fetched": elite_ranked,
            "clubs_fetched": len(upsert_clubs), "aggregation": calc_result}

