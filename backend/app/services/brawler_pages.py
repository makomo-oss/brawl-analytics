"""Compact live input for character pages, using the existing Tier calculations."""
from collections import OrderedDict
from concurrent.futures import Future
from copy import deepcopy
from threading import RLock
import time

from fastapi import HTTPException

_lock = RLock()
_page_lock = RLock()
_tier_cache: OrderedDict[tuple, dict] = OrderedDict()
_tier_pending: dict[tuple, Future] = {}
_TIER_LIMIT = 1024
_pages = OrderedDict()
_pending = {}
_epoch = 0
_PAGE_LIMIT = 128
_PAGE_TTL = 3600
_FIELDS = ("score", "win_rate", "use_rate", "total_matches", "rank_position",
           "sample_sufficient", "confidence_interval", "adjusted_win_rate")
_MAIN_MODES = {"soloShowdown", "duoShowdown", "brawlBall", "hotZone",
               "knockout", "gemGrab", "heist", "bounty"}


def _compact(stats):
    return {key: stats[key] for key in _FIELDS if key in stats}


def _tier(generation, cohort, kind=None, scope=None):
    from app.routers import meta
    key = (generation, cohort, kind, scope)
    with _lock:
        cached = _tier_cache.get(key)
        if cached is not None:
            _tier_cache.move_to_end(key)
            return cached
        pending = _tier_pending.get(key)
        owner = pending is None
        if owner:
            pending = Future()
            _tier_pending[key] = pending
        epoch = _epoch
    if not owner:
        return pending.result()
    try:
        data = meta.get_tier_list(type=cohort, sub_type=kind, id=scope)
        compacted = {**data, "characters": {name: _compact(stats)
                                            for name, stats in data["characters"].items()}}
        with _lock:
            if epoch == _epoch:
                _tier_cache[key] = compacted
                _tier_cache.move_to_end(key)
                while len(_tier_cache) > _TIER_LIMIT:
                    _tier_cache.popitem(last=False)
        pending.set_result(compacted)
        return compacted
    except BaseException as exc:
        if not pending.done():
            pending.set_exception(exc)
        raise
    finally:
        with _lock:
            if _tier_pending.get(key) is pending:
                del _tier_pending[key]


def clear_cache():
    global _epoch
    with _lock:
        _tier_cache.clear()
        _tier_pending.clear()
    with _page_lock:
        _epoch += 1
        _pages.clear()
        _pending.clear()


def snapshot(character_id=None):
    from app.routers import meta
    rows = meta._get_cached_macro_data(meta.get_db())
    with meta._MACRO_CACHE_LOCK:
        macro_gen = meta._MACRO_CACHE_GENERATION
        macro_ts = meta._MACRO_CACHE["timestamp"]
    # A fresh database snapshot has a new generation/identity, even when timestamps coincide.
    with _page_lock:
        epoch = _epoch
    generation = (epoch, macro_gen, id(rows), macro_ts)
    key = (generation, meta._normalize_id(character_id) if character_id else None)
    with _page_lock:
        cached = _pages.get(key)
        if cached and time.monotonic() - cached[0] < _PAGE_TTL:
            _pages.move_to_end(key)
            return deepcopy(cached[1])
        pending = _pending.get(key)
        owner = pending is None
        if owner:
            pending = Future()
            _pending[key] = pending
    if not owner:
        return deepcopy(pending.result())
    try:
        result = _build_snapshot(generation, character_id)
        with _page_lock:
            if epoch == _epoch:
                _pages[key] = (time.monotonic(), result)
                _pages.move_to_end(key)
                while len(_pages) > _PAGE_LIMIT:
                    _pages.popitem(last=False)
        pending.set_result(result)
        return deepcopy(result)
    except BaseException as exc:
        if not pending.done():
            pending.set_exception(exc)
        raise
    finally:
        with _page_lock:
            if _pending.get(key) is pending:
                del _pending[key]


def _build_snapshot(generation, character_id):
    from app.routers import meta
    overview = {cohort: _tier(generation, cohort) for cohort in ("global", "gachi")}
    names = sorted({name for data in overview.values() for name, stats in data["characters"].items()
                    if stats["total_matches"] > 0})
    if not names:
        raise HTTPException(503, "Character statistics are not available yet")
    name = next((name for name in names if meta._normalize_id(name) == meta._normalize_id(character_id)), None) if character_id else None
    if character_id and not name:
        raise HTTPException(404, "Character not found")
    result = {"catalog": [], "overview": overview,
              "details": {c: {} for c in overview},
              "contexts": {c: {"modes": {}, "maps": {}} for c in overview},
              "mapModes": {c: {} for c in overview}}
    if name is None:
        return result
    for cohort in overview:
        categories = meta.get_categories(type=cohort)
        for mode, maps in categories["mode_to_maps"].items():
            for map_id in maps:
                result["mapModes"][cohort].setdefault(map_id, []).append(mode)
        for kind in ("mode", "map"):
            scopes = categories[f"{kind}s"]
            if kind == "mode":
                scopes = [mode for mode in scopes if mode in _MAIN_MODES]
            for scope in scopes:
                stats = _tier(generation, cohort, kind, scope)["characters"].get(name)
                if stats and stats["total_matches"] > 0:
                    result["contexts"][cohort][f"{kind}s"][scope] = {name: stats}
        if name in overview[cohort]["characters"]:
            result["details"][cohort][name] = meta.get_character_detail(name, type=cohort)
    return result
