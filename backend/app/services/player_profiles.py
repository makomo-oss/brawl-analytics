"""One schema for all verified profile writers; syncing must not erase rank data."""
from datetime import datetime, timezone
from app.services.battle_records import clean_tag

_BRAWLER_SCALAR_KEYS = ("id", "name", "power", "rank", "trophies", "highestTrophies")
_BRAWLER_ITEM_LIST_KEYS = ("gadgets", "starPowers", "gears", "hyperCharges")
_BRAWLER_ITEM_KEYS = ("id", "name")


def _compact_brawlers(brawlers) -> list[dict]:
    """Keep only brawler fields rendered by the player dashboard and sorter."""
    if not isinstance(brawlers, list):
        return []
    compacted = []
    for entry in brawlers:
        if not isinstance(entry, dict):
            continue
        item = {k: entry[k] for k in _BRAWLER_SCALAR_KEYS if k in entry}
        for list_key in _BRAWLER_ITEM_LIST_KEYS:
            raw_items = entry.get(list_key)
            if isinstance(raw_items, list):
                item[list_key] = [
                    {k: sub[k] for k in _BRAWLER_ITEM_KEYS if k in sub}
                    for sub in raw_items
                    if isinstance(sub, dict)
                ]
        compacted.append(item)
    return compacted


def profile_record(tag: str, info: dict, *, include_brawlers: bool = True) -> dict:
    tag = clean_tag(tag)
    actual = clean_tag(info.get('tag', ''))
    if actual != tag or not info.get('name'):
        raise ValueError('Profile does not match the requested player')
    current = info.get('rankedRank') or 0
    highest = max(current, info.get('highestAllTimeRankedRank') or 0,
                  info.get('highestSeasonRankedRank') or 0)
    now_iso = datetime.now(timezone.utc).isoformat()
    unlocked_characters = {
        'ranked_rank': current,
        'highest_ranked_rank': highest,
        'ranked_name': info.get('rankedRankName', ''),
        'highest_ranked_name': info.get('highestAllTimeRankedRankName') or info.get('highestSeasonRankedRankName', ''),
        'profile_status': 'verified',
    }
    if include_brawlers:
        unlocked_characters['brawlers'] = _compact_brawlers(info.get('brawlers'))
        unlocked_characters['brawlers_cached_at'] = now_iso
    return {
        'player_tag': tag, 'name': info['name'],
        'trophies': info.get('trophies', 0),
        'highest_trophies': info.get('highestTrophies', 0),
        'unlocked_characters': unlocked_characters,
        'updated_at': now_iso,
    }
