from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

from app.routers import meta
from app.routers import match
from app.algorithm.recommender import get_weights, calculate_score, recommend_picks
from app.algorithm.statistics import posterior_rate


def setup_map(monkeypatch, db=None):
    monkeypatch.setattr(meta, "get_db", lambda: db)
    monkeypatch.setattr(meta, "_get_cached_total_analyzed", lambda db: 20)
    monkeypatch.setattr(meta, "_get_cached_macro_data", lambda db: [
        dict(character_id="colt", match_type="gachi", map_id="Dry Season", mode="bounty",
             total_matches=20, total_wins=10, weighted_matches=15, weighted_wins=7.5),
    ])


def test_draft_retains_map_pairs_without_display_only_broad_query(monkeypatch):
    setup_map(monkeypatch)
    calls = []

    def pairs(db, type, sub_type, selected_id, rank_tier, mode=None, character_id=None):
        calls.append((type, sub_type, selected_id, rank_tier, mode))
        return {"colt": [
            dict(kind="counter", char_b="bull", match_count=20, weighted_matches=15, weighted_wins=12),
            dict(kind="synergy", char_b="rico", match_count=20, weighted_matches=15, weighted_wins=12),
        ]}

    monkeypatch.setattr(meta, "_contextual_pairs", pairs)
    data = meta.get_tier_list(type="gachi", sub_type="map", id="Dry Season", mode="bounty",
                             include_details=True, include_matchup_fallback=False)
    assert calls == [("gachi", "map", "Dry Season", "all", "bounty")]
    assert "bull" in data["characters"]["colt"]["matchups"]
    assert "rico" in data["characters"]["colt"]["synergies"]


def test_pair_timeout_returns_readable_cors_response_and_is_not_cached(monkeypatch):
    calls = []

    class Database:
        def rpc(self, name, params):
            calls.append(name)
            return self

        def execute(self):
            raise APIError({"message": "canceling statement due to statement timeout", "code": "57014", "details": None, "hint": None})

    setup_map(monkeypatch, Database())
    monkeypatch.setattr(meta, "_PAIR_CONTEXT_CACHE", {})
    app = FastAPI()
    origin = "https://brawl-lab.sozai-hub.com"
    app.add_middleware(CORSMiddleware, allow_origins=[origin])
    app.include_router(meta.router)
    client = TestClient(app)
    for _ in range(2):
        response = client.get("/meta/tier-list", params={"type": "gachi", "sub_type": "map",
            "id": "Dry Season", "mode": "bounty", "include_details": True,
            "include_matchup_fallback": False}, headers={"Origin": origin})
        assert response.status_code == 503
        assert response.headers["access-control-allow-origin"] == origin
        assert response.json()["detail"].startswith("相性データを取得できませんでした")
        assert "statement timeout" not in response.text
    assert calls == ["contextual_pair_stats", "contextual_pair_stats"]


def test_recommendation_uses_map_pairs_even_when_broad_fallback_times_out(monkeypatch):
    """The unrelated display fallback must not fail a valid recommendation."""
    from types import SimpleNamespace
    from collections import OrderedDict

    calls = []

    class Database:
        def rpc(self, name, params):
            calls.append((name, params))
            if params["p_map"] is None:
                raise APIError({"message": "statement timeout", "code": "57014",
                                "details": None, "hint": None})
            return SimpleNamespace(execute=lambda: SimpleNamespace(data=[
                dict(kind="counter", char_a="colt", char_b="bull", match_count=20,
                     weighted_matches=15, weighted_wins=12),
                dict(kind="synergy", char_a="colt", char_b="rico", match_count=20,
                     weighted_matches=15, weighted_wins=12),
            ]))

    setup_map(monkeypatch, Database())
    monkeypatch.setattr(meta, "_PAIR_CONTEXT_CACHE", OrderedDict())
    app = FastAPI()
    app.include_router(match.router)
    response = TestClient(app).post("/match/recommend", json={
        "map_id": "Dry Season", "mode": "bounty", "allies": ["rico"],
        "opponents": ["bull"], "bans": [], "pick_turn": 3, "is_proxy_pick": False,
    })
    assert response.status_code == 200
    recommendation = response.json()["recommendations"][0]
    # Preserve actual selected-map counter/synergy signals using the shared v2 formula.
    counter_wr = round(posterior_rate(12, 15) * 100, 1)
    edge = counter_wr - 50.0  # bull absent from map stats => enemy_wr=50.0, baseline=50.0
    s_counter = 50.0 + max(-12.0, min(12.0, edge * 0.5))
    lift = round((posterior_rate(12, 15, 0.5) - 0.5) * 100, 1)
    s_syn = 50.0 + max(-12.0, min(12.0, lift * 0.5))
    expected = calculate_score(50.0, 50.0, s_counter, s_syn, get_weights(1, 1), 0.0)
    assert recommendation["character_id"] == "colt"
    assert recommendation["score"] == round(expected, 2)
    assert recommendation["reason"].endswith(f"Matchup:{s_counter:.1f}")
    assert calls == [("contextual_pair_stats", {"p_type": "gachi", "p_mode": "bounty",
                                              "p_map": "Dry Season", "p_rank": "all"})]


def test_get_weights_table_matches_spec_and_sums_to_one():
    cases = [
        (0, 0, (0.90, 0.10, 0.00, 0.00)),
        (1, 0, (0.65, 0.10, 0.00, 0.25)),
        (2, 0, (0.55, 0.10, 0.00, 0.35)),
        (0, 1, (0.50, 0.10, 0.40, 0.00)),
        (1, 1, (0.40, 0.10, 0.30, 0.20)),
        (2, 1, (0.40, 0.10, 0.30, 0.20)),
        (0, 2, (0.35, 0.05, 0.60, 0.00)),
        (1, 2, (0.30, 0.05, 0.40, 0.25)),
        (0, 3, (0.25, 0.05, 0.70, 0.00)),
        (1, 3, (0.15, 0.05, 0.55, 0.25)),
        (2, 3, (0.15, 0.05, 0.55, 0.25)),
    ]
    for ally_count, enemy_count, expected in cases:
        weights = get_weights(ally_count, enemy_count)
        assert weights == expected
        assert abs(sum(weights) - 1.0) < 1e-9


def _patch_tier_lists(monkeypatch, map_chars, mode_chars=None):
    mode_payload = {"characters": mode_chars if mode_chars is not None else {}}
    map_payload = {"characters": map_chars}
    monkeypatch.setattr(
        meta,
        "get_tier_list",
        lambda **kw: map_payload if kw.get("sub_type") == "map" else mode_payload,
    )


def test_enemy_referenced_counter_edge_favors_stronger_map_brawler(monkeypatch):
    # Strong enemy boss (62% adjusted WR => baseline vs boss is 38%).
    # Both candidates have equal matchup WR (46% => edge +8%, S_counter=54.0).
    # Stronger-map brawler must beat weaker-map brawler, and raw 46% is treated as positive edge.
    map_chars = {
        "boss": {"score": 58.0, "adjusted_win_rate": 62.0, "win_rate": 60.0, "matchups": {}, "sample_sufficient": True},
        "strong_map": {"score": 54.0, "matchups": {"boss": 46.0}, "sample_sufficient": True},
        "weak_map": {"score": 49.0, "matchups": {"boss": 46.0}, "sample_sufficient": True},
    }
    _patch_tier_lists(monkeypatch, map_chars)
    recs = recommend_picks("Dry Season", "bounty", [], ["boss"], 2, False)
    assert [r["character_id"] for r in recs] == ["strong_map", "weak_map"]
    assert recs[0]["reason"] == "Map:54.0, Mode:54.0, Matchup:54.0"
    assert recs[0]["score"] == 54.0
    assert recs[1]["score"] == 51.0


def test_missing_matchup_vs_strong_enemy_does_not_beat_observed(monkeypatch):
    # Against a 62% WR enemy (baseline 38%), observed 46% yields edge +8 (S_counter=54.0),
    # whereas missing matchup yields edge 0 (S_counter=50.0).
    map_chars = {
        "boss": {"score": 58.0, "adjusted_win_rate": 62.0, "matchups": {}, "sample_sufficient": True},
        "observed": {"score": 52.0, "matchups": {"boss": 46.0}, "sample_sufficient": True},
        "missing": {"score": 52.0, "matchups": {}, "sample_sufficient": True},
    }
    _patch_tier_lists(monkeypatch, map_chars)
    recs = recommend_picks("Dry Season", "bounty", [], ["boss"], 2, False)
    assert [r["character_id"] for r in recs] == ["observed", "missing"]
    assert recs[0]["score"] == round(0.50 * 52.0 + 0.10 * 52.0 + 0.40 * 54.0, 2)
    assert recs[1]["score"] == round(0.50 * 52.0 + 0.10 * 52.0 + 0.40 * 50.0, 2)


def test_hard_counter_penalty_differentiates_polarized_from_even_matchups(monkeypatch):
    # Both candidates average -1.0 edge vs two 50% WR enemies:
    # polarized: (62%, 36%) -> hard penalty (44-36)*0.5 = 4.0 on 36% (avg 2.0) -> S_counter = 50 + (-1 - 2)*0.5 = 48.5
    # steady:    (49%, 49%) -> no hard penalty -> S_counter = 50 + (-1)*0.5 = 49.5
    map_chars = {
        "e1": {"score": 50.0, "adjusted_win_rate": 50.0, "matchups": {}, "sample_sufficient": True},
        "e2": {"score": 50.0, "adjusted_win_rate": 50.0, "matchups": {}, "sample_sufficient": True},
        "polarized": {"score": 52.0, "matchups": {"e1": 62.0, "e2": 36.0}, "sample_sufficient": True},
        "steady": {"score": 52.0, "matchups": {"e1": 49.0, "e2": 49.0}, "sample_sufficient": True},
    }
    _patch_tier_lists(monkeypatch, map_chars)
    recs = recommend_picks("Dry Season", "bounty", [], ["e1", "e2"], 4, False)
    assert [r["character_id"] for r in recs] == ["steady", "polarized"]
    assert recs[0]["reason"] == "Map:52.0, Mode:52.0, Matchup:49.5"
    assert recs[1]["reason"] == "Map:52.0, Mode:52.0, Matchup:48.5"
    assert recs[0]["score"] > recs[1]["score"]


def test_blind_pick_penalty_applies_on_pick_1_and_zero_on_pick_6(monkeypatch):
    # Fragile gets crushed (32% => severity 12) by threat1 only on Pick 1:
    # worst_severity = 12 / 3 = 4.0, penalty = 4.0 * 0.18 * (3/3) = 0.72.
    map_chars_pair = {
        "threat1": {"score": 55.0, "adjusted_win_rate": 50.0, "matchups": {}, "sample_sufficient": True},
        "fragile": {"score": 52.0, "matchups": {"threat1": 32.0}, "sample_sufficient": True},
        "safe": {"score": 52.0, "matchups": {"threat1": 50.0}, "sample_sufficient": True},
    }
    _patch_tier_lists(monkeypatch, map_chars_pair)
    pick1 = {r["character_id"]: r for r in recommend_picks("Dry Season", "bounty", [], [], 1, False)}
    assert pick1["safe"]["score"] == 52.0
    assert pick1["fragile"]["score"] == round(52.0 - 0.72, 2)

    # Three extreme hard counters cap the blind-pick penalty at 2.5 (34.0 * 0.18 = 6.12 -> 2.5).
    map_chars_capped = {
        "threat1": {"score": 55.0, "matchups": {}, "sample_sufficient": True},
        "threat2": {"score": 54.0, "matchups": {}, "sample_sufficient": True},
        "threat3": {"score": 53.0, "matchups": {}, "sample_sufficient": True},
        "fragile": {
            "score": 57.0,
            "matchups": {"threat1": 10.0, "threat2": 10.0, "threat3": 10.0},
            "sample_sufficient": True,
        },
    }
    _patch_tier_lists(monkeypatch, map_chars_capped)
    capped = {r["character_id"]: r for r in recommend_picks("Dry Season", "bounty", [], [], 1, False)}
    assert capped["fragile"]["score"] == round(57.0 - 2.5, 2)

    # With 3 enemies locked (Pick 6), remaining_enemy_picks == 0 => penalty is 0 even with hard counter open.
    map_chars_pick6 = {
        "e1": {"score": 50.0, "adjusted_win_rate": 50.0, "matchups": {}, "sample_sufficient": True},
        "e2": {"score": 50.0, "adjusted_win_rate": 50.0, "matchups": {}, "sample_sufficient": True},
        "e3": {"score": 50.0, "adjusted_win_rate": 50.0, "matchups": {}, "sample_sufficient": True},
        "open_threat": {"score": 60.0, "adjusted_win_rate": 50.0, "matchups": {}, "sample_sufficient": True},
        "fragile": {"score": 52.0, "matchups": {"open_threat": 20.0}, "sample_sufficient": True},
        "safe": {"score": 52.0, "matchups": {"open_threat": 50.0}, "sample_sufficient": True},
    }
    _patch_tier_lists(monkeypatch, map_chars_pick6)
    pick6 = {r["character_id"]: r for r in recommend_picks("Dry Season", "bounty", [], ["e1", "e2", "e3"], 6, False)}
    assert pick6["fragile"]["score"] == pick6["safe"]["score"] == round(0.30 * 52.0 + 0.70 * 50.0, 2)


def test_mode_insufficient_sample_falls_back_to_map_score(monkeypatch):
    map_chars = {
        "colt": {"score": 52.0, "matchups": {}, "sample_sufficient": True},
        "piper": {"score": 52.0, "matchups": {}, "sample_sufficient": True},
    }
    mode_chars = {
        "colt": {"score": 90.0, "sample_sufficient": False},
        "piper": {"score": 62.0, "sample_sufficient": True},
    }
    _patch_tier_lists(monkeypatch, map_chars, mode_chars)
    recs = {r["character_id"]: r for r in recommend_picks("Dry Season", "bounty", [], [], 1, False)}
    assert recs["colt"]["reason"] == "Map:52.0, Mode:52.0, Matchup:50.0"
    assert recs["colt"]["score"] == 52.0
    assert recs["piper"]["reason"] == "Map:52.0, Mode:62.0, Matchup:50.0"
    assert recs["piper"]["score"] == 53.0


def test_kamo_tenteki_fallback_is_not_used_when_matchups_missing(monkeypatch):
    map_chars = {
        "boss": {"score": 50.0, "adjusted_win_rate": 50.0, "matchups": {}, "sample_sufficient": True},
        "with_labels_only": {
            "score": 52.0,
            "matchups": {},
            "kamo": [{"brawler": "boss", "name": "Boss", "win_rate": 85.0, "matches": 100}],
            "tenteki": [{"brawler": "open_threat", "name": "Open", "win_rate": 15.0, "matches": 100}],
            "sample_sufficient": True,
        },
        "with_none_matchups": {
            "score": 52.0,
            "matchups": None,
            "kamo": [{"brawler": "boss", "name": "Boss", "win_rate": 85.0, "matches": 100}],
            "sample_sufficient": True,
        },
        "open_threat": {"score": 60.0, "adjusted_win_rate": 50.0, "matchups": {}, "sample_sufficient": True},
    }
    _patch_tier_lists(monkeypatch, map_chars)
    recs = {r["character_id"]: r for r in recommend_picks("Dry Season", "bounty", [], ["boss"], 2, False)}
    # Neither kamo nor tenteki affects S_counter or blind_pick_penalty.
    expected = round(0.50 * 52.0 + 0.10 * 52.0 + 0.40 * 50.0, 2)
    assert recs["with_labels_only"]["reason"] == "Map:52.0, Mode:52.0, Matchup:50.0"
    assert recs["with_labels_only"]["score"] == expected
    assert recs["with_none_matchups"]["reason"] == "Map:52.0, Mode:52.0, Matchup:50.0"
    assert recs["with_none_matchups"]["score"] == expected


def test_recommender_handles_normalized_bidirectional_pairs_and_non_finite_values(monkeypatch):
    # "Mr. P" has no direct matchup dict entry for "colt", so reverse lookup from "Colt" must apply.
    # Also test synergy lift == 0.0 and NaN/None safety.
    map_chars = {
        "Mr. P": {
            "score": 52.0,
            "adjusted_win_rate": 50.0,
            "matchups": {},
            "synergies": {"R-T": {"lift": 0.0}},
            "sample_sufficient": True,
        },
        "Colt": {
            "score": 50.0,
            "adjusted_win_rate": 50.0,
            "matchups": {"mrp": 40.0},  # Mr. P has 60.0% WR vs Colt
            "synergies": {},
            "sample_sufficient": True,
        },
        "R-T": {
            "score": float("nan"),
            "synergies": {},
            "sample_sufficient": True,
        },
    }
    mode_chars = {"mr. p": {"score": float("inf"), "sample_sufficient": True}}
    _patch_tier_lists(monkeypatch, map_chars, mode_chars)
    recs = recommend_picks("Dry Season", "bounty", ["r-t"], ["COLT"], 3, False)
    assert len(recs) == 1
    assert recs[0]["character_id"] == "Mr. P"
    # S_map=52.0, S_mode fallback=52.0, edge=60-50=+10 => S_counter=55.0, S_syn=50.0
    # weights(ally=1, enemy=1) = (0.40, 0.10, 0.30, 0.20)
    expected = round(0.40 * 52.0 + 0.10 * 52.0 + 0.30 * 55.0 + 0.20 * 50.0, 2)
    assert recs[0]["score"] == expected
    assert recs[0]["reason"] == "Map:52.0, Mode:52.0, Matchup:55.0"
