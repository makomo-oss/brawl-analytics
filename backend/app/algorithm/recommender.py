import math

PAIR_SCALE = 0.5
PAIR_CAP = 12.0
HARD_COUNTER_THRESHOLD = 44.0
HARD_LOSS_EDGE_THRESHOLD = -4.0
HARD_LOSS_PENALTY_WEIGHT = 0.5
BLIND_PICK_TOP_THREATS = 15
BLIND_PICK_WORST_COUNT = 3
BLIND_PICK_PENALTY_WEIGHT = 0.18
BLIND_PICK_PENALTY_CAP = 2.5


def get_weights(ally_count: int, enemy_count: int) -> tuple[float, float, float, float]:
    """Return (W_map, W_mode, W_counter, W_syn) summing to 1.00 for the current draft state."""
    ally = max(0, int(ally_count))
    enemy = max(0, int(enemy_count))
    if enemy == 0:
        if ally == 0:
            return (0.90, 0.10, 0.00, 0.00)
        if ally == 1:
            return (0.65, 0.10, 0.00, 0.25)
        return (0.55, 0.10, 0.00, 0.35)
    if enemy == 1:
        return (0.50, 0.10, 0.40, 0.00) if ally == 0 else (0.40, 0.10, 0.30, 0.20)
    if enemy == 2:
        return (0.35, 0.05, 0.60, 0.00) if ally == 0 else (0.30, 0.05, 0.40, 0.25)
    return (0.25, 0.05, 0.70, 0.00) if ally == 0 else (0.15, 0.05, 0.55, 0.25)


def calculate_score(
    s_map: float,
    s_mode: float,
    s_counter: float,
    s_syn: float,
    weights: tuple[float, float, float, float],
    blind_pick_penalty: float = 0.0,
) -> float:
    w_map, w_mode, w_counter, w_syn = weights
    return w_map * s_map + w_mode * s_mode + w_counter * s_counter + w_syn * s_syn - blind_pick_penalty


def _finite_float(value: object) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    f = float(value)
    return f if math.isfinite(f) else None


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def _normalize_mapping(raw: object, normalize_id) -> dict:
    if not isinstance(raw, dict):
        return {}
    normalized: dict = {}
    for k, v in raw.items():
        if not isinstance(k, str):
            continue
        nk = normalize_id(k)
        if not nk:
            continue
        if (k == nk and v is not None) or nk not in normalized or normalized[nk] is None:
            normalized[nk] = v
    return normalized


def _get_matchup_win_rate(
    matchups_by_norm: dict[str, dict],
    norm_char: str,
    norm_enemy: str,
) -> float | None:
    direct = _finite_float(matchups_by_norm.get(norm_char, {}).get(norm_enemy))
    if direct is not None:
        return direct
    reverse = _finite_float(matchups_by_norm.get(norm_enemy, {}).get(norm_char))
    if reverse is not None:
        return 100.0 - reverse
    return None


def _get_pair_synergy_lift(
    synergies_by_norm: dict[str, dict],
    norm_char: str,
    norm_ally: str,
) -> float | None:
    direct_entry = synergies_by_norm.get(norm_char, {}).get(norm_ally)
    if isinstance(direct_entry, dict):
        direct_lift = _finite_float(direct_entry.get("lift"))
        if direct_lift is not None:
            return direct_lift
    reverse_entry = synergies_by_norm.get(norm_ally, {}).get(norm_char)
    if isinstance(reverse_entry, dict):
        reverse_lift = _finite_float(reverse_entry.get("lift"))
        if reverse_lift is not None:
            return reverse_lift
    return None


def _compute_blind_pick_penalty(
    matchups_by_norm: dict[str, dict],
    norm_char: str,
    open_meta_threats: list[str],
    remaining_enemy_picks: int,
) -> float:
    if remaining_enemy_picks <= 0:
        return 0.0
    severities: list[float] = []
    for norm_threat in open_meta_threats:
        if norm_threat == norm_char:
            continue
        wr = _get_matchup_win_rate(matchups_by_norm, norm_char, norm_threat)
        if wr is not None and wr < HARD_COUNTER_THRESHOLD:
            severities.append(HARD_COUNTER_THRESHOLD - wr)
    severities.sort(reverse=True)
    worst_severity = sum(severities[:BLIND_PICK_WORST_COUNT]) / float(BLIND_PICK_WORST_COUNT)
    exposure_factor = remaining_enemy_picks / 3.0
    return min(BLIND_PICK_PENALTY_CAP, worst_severity * BLIND_PICK_PENALTY_WEIGHT * exposure_factor)


def recommend_picks(
    map_id: str,
    mode: str,
    allies: list[str],
    opponents: list[str],
    pick_turn: int,
    is_proxy_pick: bool,
    bans: list[str] | None = None,
):
    from app.routers.meta import get_tier_list, _normalize_id

    # Recommendation uses the selected map's matchups/synergies, never the
    # display-only broad kamo/tenteki fallback. Avoid its full-history RPC.
    map_data = get_tier_list(
        type="gachi",
        sub_type="map",
        id=map_id,
        include_details=True,
        mode=mode,
        include_matchup_fallback=False,
    )
    mode_data = get_tier_list(type="gachi", sub_type="mode", id=mode)
    norm_allies = list(dict.fromkeys(n for c in (allies or []) if (n := _normalize_id(c))))
    norm_opponents = list(dict.fromkeys(n for c in (opponents or []) if (n := _normalize_id(c))))
    norm_bans = {n for c in (bans or []) if (n := _normalize_id(c))}
    excluded = set(norm_allies) | set(norm_opponents) | norm_bans

    mode_chars: dict[str, dict] = {}
    for k, v in (mode_data.get("characters") or {}).items():
        if not isinstance(v, dict):
            continue
        nk = _normalize_id(k)
        if nk and (k == nk or nk not in mode_chars):
            mode_chars[nk] = v

    map_chars = map_data.get("characters") or {}
    stats_by_norm: dict[str, dict] = {}
    matchups_by_norm: dict[str, dict] = {}
    synergies_by_norm: dict[str, dict] = {}
    for char, stats in map_chars.items():
        if not isinstance(stats, dict):
            continue
        norm_char = _normalize_id(char)
        if not norm_char:
            continue
        if char == norm_char or norm_char not in stats_by_norm:
            stats_by_norm[norm_char] = stats
            matchups_by_norm[norm_char] = _normalize_mapping(stats.get("matchups"), _normalize_id)
            synergies_by_norm[norm_char] = _normalize_mapping(stats.get("synergies"), _normalize_id)

    open_meta_candidates: list[tuple[float, str, str]] = []
    for char, stats in map_chars.items():
        if not isinstance(stats, dict) or stats.get("sample_sufficient", True) is False:
            continue
        norm_char = _normalize_id(char)
        if not norm_char or norm_char in excluded:
            continue
        raw_score = _finite_float(stats.get("score"))
        open_meta_candidates.append((raw_score if raw_score is not None else 50.0, char, norm_char))
    open_meta_candidates.sort(key=lambda item: (-item[0], item[1]))
    open_meta_threats = [item[2] for item in open_meta_candidates[:BLIND_PICK_TOP_THREATS]]

    weights = get_weights(len(norm_allies), len(norm_opponents))
    remaining_enemy_picks = max(0, 3 - len(norm_opponents))
    results = []
    for char, stats in map_chars.items():
        if not isinstance(stats, dict) or stats.get("sample_sufficient", True) is False:
            continue
        norm_char = _normalize_id(char)
        if not norm_char or norm_char in excluded:
            continue

        raw_map_score = _finite_float(stats.get("score"))
        map_score = raw_map_score if raw_map_score is not None else 50.0

        mode_entry = mode_chars.get(norm_char)
        raw_mode_score = (
            _finite_float(mode_entry.get("score"))
            if isinstance(mode_entry, dict) and mode_entry.get("sample_sufficient", True) is not False
            else None
        )
        mode_score = raw_mode_score if raw_mode_score is not None else map_score

        if norm_opponents:
            edge_sum = 0.0
            hard_penalty_sum = 0.0
            for norm_enemy in norm_opponents:
                enemy_stats = stats_by_norm.get(norm_enemy)
                raw_enemy_wr = None
                if isinstance(enemy_stats, dict):
                    raw_enemy_wr = _finite_float(enemy_stats.get("adjusted_win_rate"))
                    if raw_enemy_wr is None:
                        raw_enemy_wr = _finite_float(enemy_stats.get("win_rate"))
                enemy_wr = _clamp(raw_enemy_wr if raw_enemy_wr is not None else 50.0, 1.0, 99.0)
                baseline_vs_enemy = 100.0 - enemy_wr
                wr = _get_matchup_win_rate(matchups_by_norm, norm_char, norm_enemy)
                if wr is not None:
                    edge = wr - baseline_vs_enemy
                    hard_penalty = (
                        (HARD_COUNTER_THRESHOLD - wr) * HARD_LOSS_PENALTY_WEIGHT
                        if wr < HARD_COUNTER_THRESHOLD and edge < HARD_LOSS_EDGE_THRESHOLD
                        else 0.0
                    )
                else:
                    edge = 0.0
                    hard_penalty = 0.0
                edge_sum += edge
                hard_penalty_sum += hard_penalty
            avg_edge = edge_sum / len(norm_opponents)
            avg_hard_penalty = hard_penalty_sum / len(norm_opponents)
            counter = 50.0 + _clamp((avg_edge - avg_hard_penalty) * PAIR_SCALE, -PAIR_CAP, PAIR_CAP)
        else:
            counter = 50.0

        if norm_allies:
            lift_sum = 0.0
            for norm_ally in norm_allies:
                lift = _get_pair_synergy_lift(synergies_by_norm, norm_char, norm_ally)
                if lift is not None:
                    lift_sum += lift
            avg_lift = lift_sum / len(norm_allies)
            synergy = 50.0 + _clamp(avg_lift * PAIR_SCALE, -PAIR_CAP, PAIR_CAP)
        else:
            synergy = 50.0

        blind_pick_penalty = _compute_blind_pick_penalty(
            matchups_by_norm, norm_char, open_meta_threats, remaining_enemy_picks
        )
        score = calculate_score(map_score, mode_score, counter, synergy, weights, blind_pick_penalty)
        results.append({
            "character_id": char,
            "score": round(score, 2),
            "reason": f"Map:{map_score:.1f}, Mode:{mode_score:.1f}, Matchup:{counter:.1f}",
            "personalization_available": False,
        })
    return sorted(results, key=lambda r: (-r["score"], r["character_id"]))[:3]
