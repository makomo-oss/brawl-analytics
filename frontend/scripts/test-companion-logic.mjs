import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { build } from "esbuild"

async function importTs(entryPoint) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "esm",
    platform: "neutral",
    tsconfig: "tsconfig.json",
    write: false,
  })
  const b64 = Buffer.from(result.outputFiles[0].contents).toString("base64")
  return import(`data:text/javascript;base64,${b64}`)
}

const {
  PAIR_SCALE,
  PAIR_CAP,
  HARD_COUNTER_THRESHOLD,
  HARD_LOSS_EDGE_THRESHOLD,
  HARD_LOSS_PENALTY_WEIGHT,
  BLIND_PICK_TOP_THREATS,
  BLIND_PICK_WORST_COUNT,
  BLIND_PICK_PENALTY_WEIGHT,
  BLIND_PICK_PENALTY_CAP,
  normalizeBrawlerId,
  isCharInList,
  buildTierLookup,
  getDraftWeights,
  expectedMatchupWinRate,
  getCharStats,
  getMatchupWinRate,
  getPairSynergyLift,
  resolveTier,
  computeBlindPickPenalty,
  computeBanSuggestions,
  computePickSuggestions,
  computeDraftPrediction,
  formatSignedPercentagePoints,
  resolveTurnPicks,
} = await importTs("src/lib/companion-logic.ts")

// Constants match shared backend specification
assert.equal(PAIR_SCALE, 0.5)
assert.equal(PAIR_CAP, 12.0)
assert.equal(HARD_COUNTER_THRESHOLD, 44.0)
assert.equal(HARD_LOSS_EDGE_THRESHOLD, -4.0)
assert.equal(HARD_LOSS_PENALTY_WEIGHT, 0.5)
assert.equal(BLIND_PICK_TOP_THREATS, 15)
assert.equal(BLIND_PICK_WORST_COUNT, 3)
assert.equal(BLIND_PICK_PENALTY_WEIGHT, 0.18)
assert.equal(BLIND_PICK_PENALTY_CAP, 2.5)

// 1. Normalized ID matching & exclusion
assert.equal(normalizeBrawlerId(" Mr. P "), "mrp")
assert.equal(normalizeBrawlerId("mr. p"), "mrp")
assert.equal(normalizeBrawlerId("mrp"), "mrp")
assert.equal(normalizeBrawlerId("Larry & Lawrie"), "larrylawrie")
assert.equal(normalizeBrawlerId("8-Bit"), "8bit")
assert.equal(normalizeBrawlerId("r_t"), "rt")
assert.equal(isCharInList("Mr. P", ["mrp"]), true)
assert.equal(isCharInList("mr. p", ["Mr. P"]), true)
assert.equal(isCharInList("mrp", ["mr. p"]), true)
assert.equal(isCharInList("colt", ["mr. p"]), false)
assert.equal(isCharInList("", ["mr. p"]), false)

// Weight table (all 9 buckets + boundary checks)
const weightCases = [
  [0, 0, { W_map: 0.90, W_mode: 0.10, W_counter: 0.00, W_syn: 0.00 }],
  [1, 0, { W_map: 0.65, W_mode: 0.10, W_counter: 0.00, W_syn: 0.25 }],
  [2, 0, { W_map: 0.55, W_mode: 0.10, W_counter: 0.00, W_syn: 0.35 }],
  [3, 0, { W_map: 0.55, W_mode: 0.10, W_counter: 0.00, W_syn: 0.35 }],
  [0, 1, { W_map: 0.50, W_mode: 0.10, W_counter: 0.40, W_syn: 0.00 }],
  [1, 1, { W_map: 0.40, W_mode: 0.10, W_counter: 0.30, W_syn: 0.20 }],
  [2, 1, { W_map: 0.40, W_mode: 0.10, W_counter: 0.30, W_syn: 0.20 }],
  [0, 2, { W_map: 0.35, W_mode: 0.05, W_counter: 0.60, W_syn: 0.00 }],
  [1, 2, { W_map: 0.30, W_mode: 0.05, W_counter: 0.40, W_syn: 0.25 }],
  [0, 3, { W_map: 0.25, W_mode: 0.05, W_counter: 0.70, W_syn: 0.00 }],
  [1, 3, { W_map: 0.15, W_mode: 0.05, W_counter: 0.55, W_syn: 0.25 }],
  [2, 4, { W_map: 0.15, W_mode: 0.05, W_counter: 0.55, W_syn: 0.25 }],
]
for (const [ally, enemy, expected] of weightCases) {
  const actual = getDraftWeights(ally, enemy)
  assert.deepEqual(actual, expected, `weights mismatch for ally=${ally}, enemy=${enemy}`)
  const sum = actual.W_map + actual.W_mode + actual.W_counter + actual.W_syn
  assert.ok(Math.abs(sum - 1.0) < 1e-12, `weights must sum to 1 for ally=${ally}, enemy=${enemy}`)
}

// 2. kamo/tenteki fallback must NOT be used in getMatchupWinRate
const kamoMeta = {
  characters: {
    "Mr. P": {
      score: 52,
      kamo: [{ brawler: "Shelly", win_rate: 80 }],
      tenteki: [{ brawler: "Bull", win_rate: 20 }],
      matchups: { colt: 63.0, mortis: Number.NaN },
      synergies: { colt: { lift: 0.0 }, jessie: { lift: 3.2 } },
    },
    Shelly: { score: 50, matchups: {} },
    Bull: { score: 50, matchups: {} },
    Colt: { score: 50, matchups: { mortis: 45.0 } },
    Mortis: { score: 50, matchups: { mrp: 60.0 } },
    Jessie: { score: 50, synergies: {} },
  },
}
assert.equal(getMatchupWinRate(kamoMeta, "mrp", "shelly"), null, "kamo fallback must NOT be used")
assert.equal(getMatchupWinRate(kamoMeta, "Mr. P", "Bull"), null, "tenteki fallback must NOT be used")
assert.equal(getMatchupWinRate(kamoMeta, "mrp", "colt"), 63.0, "direct normalized matchup")
assert.equal(getMatchupWinRate(kamoMeta, "colt", "Mr. P"), 37.0, "reverse bidirectional matchup")
assert.equal(getMatchupWinRate(kamoMeta, "Mr. P", "Mortis"), 40.0, "NaN forward entry falls through to valid reverse entry")
assert.equal(getPairSynergyLift(kamoMeta, "mrp", "colt"), 0.0, "0.0 lift is preserved")
assert.equal(getPairSynergyLift(kamoMeta, "jessie", "Mr. P"), 3.2, "reverse bidirectional synergy")
assert.equal(getPairSynergyLift(kamoMeta, "shelly", "bull"), null, "missing synergy returns null")
assert.equal(getCharStats(kamoMeta, "mrp")?.score, 52)
assert.equal(getCharStats(kamoMeta, "constructor"), null, "prototype key must not match")
assert.equal(getMatchupWinRate(kamoMeta, "Mr. P", "toString"), null, "prototype key must not match")

// 3. Enemy-referenced counterEdge
// Case A: Equal matchup wr (52%) vs enemy; stronger-map brawler must beat weaker-map brawler.
const equalWrMeta = {
  characters: {
    enemy: { score: 55, adjusted_win_rate: 56 },
    strongMap: { score: 54, mode_score: 54, matchups: { enemy: 52 } },
    weakMap: { score: 49, mode_score: 49, matchups: { enemy: 52 } },
  },
}
const equalWrRecs = computePickSuggestions({
  metaData: equalWrMeta,
  turnAllyPicks: [],
  turnEnemyPicks: ["enemy"],
  excludedList: ["enemy"],
  locale: "en",
})
assert.equal(equalWrRecs[0].name, "strongMap")
assert.equal(equalWrRecs[1].name, "weakMap")
assert.equal(equalWrRecs[0].counterScore, equalWrRecs[1].counterScore)
assert.ok(equalWrRecs[0].score > equalWrRecs[1].score)

// Case B: Missing matchup vs strong enemy (edge=0) does NOT beat good observed matchup
const missingVsObservedMeta = {
  characters: {
    strongEnemy: { score: 55, adjusted_win_rate: 58 }, // baselineVsEnemy = 42
    observedCounter: { score: 50, mode_score: 50, matchups: { strongenemy: 54 } }, // edge = +12
    missingMatchup: { score: 50, mode_score: 50, matchups: {} }, // edge = 0
  },
}
const missingRecs = computePickSuggestions({
  metaData: missingVsObservedMeta,
  turnAllyPicks: [],
  turnEnemyPicks: ["strongEnemy"],
  excludedList: ["strongEnemy"],
  locale: "en",
})
assert.equal(missingRecs[0].name, "observedCounter")
assert.equal(missingRecs[0].counterScore, 56.0) // 50 + (12 * 0.5)
assert.equal(missingRecs[1].name, "missingMatchup")
assert.equal(missingRecs[1].counterScore, 50.0)
assert.ok(missingRecs[0].score > missingRecs[1].score)

// Case C: Verify enemy adjusted_win_rate baseline shifts counter edge (baselineVsEnemy = 100 - enemyWr)
const highWrEnemyMeta = {
  characters: {
    metaBoss: { score: 55, adjusted_win_rate: 60 }, // baseline = 40
    candidate: { score: 50, mode_score: 50, matchups: { metaboss: 50 } }, // edge = +10 -> S_counter = 55
  },
}
const bossRecs = computePickSuggestions({
  metaData: highWrEnemyMeta,
  turnAllyPicks: [],
  turnEnemyPicks: ["metaBoss"],
  excludedList: ["metaBoss"],
})
assert.equal(bossRecs[0].counterScore, 55.0)

// 4. Hard-counter penalty differentiates (62%, 36%) from (49%, 49%)
const hardCounterMeta = {
  characters: {
    e1: { score: 50, adjusted_win_rate: 50 },
    e2: { score: 50, adjusted_win_rate: 50 },
    polar: { score: 50, mode_score: 50, matchups: { e1: 62, e2: 36 } }, // avgEdge = -1, hardPenalty = (44-36)*0.5/2 = 2
    steady: { score: 50, mode_score: 50, matchups: { e1: 49, e2: 49 } }, // avgEdge = -1, hardPenalty = 0
  },
}
const hcRecs = computePickSuggestions({
  metaData: hardCounterMeta,
  turnAllyPicks: [],
  turnEnemyPicks: ["e1", "e2"],
  excludedList: ["e1", "e2"],
  locale: "en",
})
assert.equal(hcRecs[0].name, "steady")
assert.equal(hcRecs[0].counterScore, 49.5) // 50 + (-1 - 0) * 0.5
assert.equal(hcRecs[1].name, "polar")
assert.equal(hcRecs[1].counterScore, 48.5) // 50 + (-1 - 2) * 0.5
assert.ok(hcRecs[0].score > hcRecs[1].score)

// 5. Blind-pick vulnerability penalty applies on enemyCount < 3 and is 0 on enemyCount === 3
const blindChars = {
  vulnerable: { score: 55, mode_score: 55, matchups: { t1: 30, t2: 32, t3: 34 } },
  t1: { score: 54, mode_score: 54, matchups: {} },
  t2: { score: 53, mode_score: 53, matchups: {} },
  t3: { score: 52, mode_score: 52, matchups: {} },
  ignoredLowSample: { score: 99, sample_sufficient: false, matchups: { vulnerable: 99 } },
}
const blindMeta = { characters: blindChars }
const pen3 = computeBlindPickPenalty(blindMeta, "vulnerable", new Set(), 3)
// severities: 14, 12, 10 -> avg / 3 = 12 -> 12 * 0.18 * (3/3) = 2.16
assert.ok(Math.abs(pen3 - 2.16) < 1e-9, `expected 2.16, got ${pen3}`)
const pen2 = computeBlindPickPenalty(blindMeta, "vulnerable", new Set(), 2)
assert.ok(Math.abs(pen2 - 1.44) < 1e-9, `expected 1.44, got ${pen2}`)
const pen1 = computeBlindPickPenalty(blindMeta, "vulnerable", new Set(), 1)
assert.ok(Math.abs(pen1 - 0.72) < 1e-9, `expected 0.72, got ${pen1}`)
assert.equal(computeBlindPickPenalty(blindMeta, "vulnerable", new Set(), 0), 0)
assert.equal(computeBlindPickPenalty(blindMeta, "vulnerable", new Set(), -1), 0)

// Cap check (2.5)
const cappedMeta = {
  characters: {
    fragile: { score: 55, matchups: { t1: 10, t2: 10, t3: 10 } },
    t1: { score: 54 },
    t2: { score: 53 },
    t3: { score: 52 },
  },
}
assert.equal(computeBlindPickPenalty(cappedMeta, "fragile", new Set(), 3), 2.5)

// Verify enemyCount === 3 produces blindPickPenalty === 0 in computePickSuggestions
const pick1 = computePickSuggestions({
  metaData: blindMeta,
  turnAllyPicks: [],
  turnEnemyPicks: [],
  excludedList: [],
}).find(r => r.name === "vulnerable")
assert.ok(pick1.blindPickPenalty > 0)
const pick6 = computePickSuggestions({
  metaData: blindMeta,
  turnAllyPicks: [],
  turnEnemyPicks: ["t1", "t2", "t3"],
  excludedList: ["t1", "t2", "t3"],
})
assert.equal(pick6.find(r => r.name === "vulnerable").blindPickPenalty, 0)

// Fixed divisor 3.0 check when only 1 hard counter threat exists
const singleThreatMeta = {
  characters: {
    c: { score: 55, matchups: { t1: 29 } }, // severity = 15, worstSeverity = 15 / 3 = 5, penalty = 5 * 0.18 = 0.9
    t1: { score: 54 },
  },
}
assert.ok(Math.abs(computeBlindPickPenalty(singleThreatMeta, "c", new Set(), 3) - 0.9) < 1e-9)

// 6. Dynamic Tier badges for realistic v10 scores
const badgeMeta = {
  tiers: {
    "S+": ["alpha"],
    S: ["beta", "gamma"],
    A: ["delta"],
    "N/A": ["excluded_na"],
  },
  characters: {
    alpha: {
      score: 53.8,
      mode_score: 55.2,
      map_tier: "S+",
      mode_tier: "S",
      matchups: { enemy: 62 },
    },
    beta: {
      score: 52.0,
      mode_score: 52.9, // < S_map + 1.0, mode badge must NOT fire
      map_tier: "S",
      mode_tier: "S",
      matchups: { enemy: 55 },
      synergies: { ally: { lift: 5.0 } },
    },
    gamma: {
      score: 52.0,
      mode_score: 53.0, // == S_map + 1.0, mode badge MUST fire
      mode_tier: "S+",
      synergies: { ally: { lift: 2.5 } },
    },
    delta: {
      score: 49.0,
      mode_score: 49.0,
      map_tier: "A",
      mode_tier: "A",
    },
    enemy: { score: 50, adjusted_win_rate: 50 },
    ally: { score: 50 },
    excluded_na: { score: 45, sample_sufficient: false },
  },
}
const badgeRecsEn = computePickSuggestions({
  metaData: badgeMeta,
  turnAllyPicks: ["ally"],
  turnEnemyPicks: ["enemy"],
  excludedList: ["ally", "enemy"],
  selectedMode: "brawlBall",
  locale: "en",
  getBrawlerName: id => id.toUpperCase(),
  translateMode: () => "Brawl Ball",
})
const alphaBadgeTypes = badgeRecsEn.find(r => r.name === "alpha").badges.map(b => b.label)
assert.ok(alphaBadgeTypes.includes("🔥 Hard Counter to ENEMY (62%)"))
assert.ok(alphaBadgeTypes.includes("👑 Map S+ Tier"))
assert.ok(alphaBadgeTypes.includes("🎯 Brawl Ball Specialist"))

const betaBadgeTypes = badgeRecsEn.find(r => r.name === "beta").badges.map(b => b.label)
assert.ok(betaBadgeTypes.includes("⚔️ Counters ENEMY (55%)"))
assert.ok(betaBadgeTypes.includes("⚡ Elite Synergy w/ ALLY (+5.0%)"))
assert.ok(betaBadgeTypes.includes("🗺️ Top Map Pick"))
assert.ok(!betaBadgeTypes.some(l => l.includes("Specialist")), "S_mode < S_map + 1.0 must not trigger mode badge")

const gammaBadgeTypes = badgeRecsEn.find(r => r.name === "gamma").badges.map(b => b.label)
assert.ok(gammaBadgeTypes.includes("🤝 Strong Synergy w/ ALLY (+2.5%)"))
assert.ok(gammaBadgeTypes.includes("🗺️ Top Map Pick"), "falls back to metaData.tiers for map tier")
assert.ok(gammaBadgeTypes.includes("🎯 Brawl Ball Specialist"), "S_mode >= S_map + 1.0 triggers mode badge")

const deltaBadgeTypes = badgeRecsEn.find(r => r.name === "delta").badges.map(b => b.label)
assert.deepEqual(deltaBadgeTypes, ["Safe Pick"])

// Japanese badges & fallback
const badgeRecsJa = computePickSuggestions({
  metaData: badgeMeta,
  turnAllyPicks: ["ally"],
  turnEnemyPicks: ["enemy"],
  excludedList: ["ally", "enemy"],
  selectedMode: "brawlBall",
  locale: "ja",
  getBrawlerName: id => id,
  translateMode: () => "ブロストライカー",
})
assert.ok(badgeRecsJa.find(r => r.name === "alpha").badges.some(b => b.label === "🔥 enemyを完封 (62%)"))
assert.ok(badgeRecsJa.find(r => r.name === "alpha").badges.some(b => b.label === "👑 マップS+ Tier"))
assert.ok(badgeRecsJa.find(r => r.name === "alpha").badges.some(b => b.label === "🎯 ブロストライカー特化"))
assert.deepEqual(badgeRecsJa.find(r => r.name === "delta").badges.map(b => b.label), ["安定ピック"])

// 7. computeBanSuggestions marks firstPickCandidate on safe S+ top candidates (up to 2) ONLY when isFirstPickAllyBan === true
const banMeta = {
  tiers: {
    "S+": ["risky_sp", "safe_sp_1", "safe_sp_2", "safe_sp_3"],
    S: ["safe_s"],
  },
  characters: {
    risky_sp: { score: 56.0, matchups: { counter1: 28 } }, // severity=16 -> 16/3*0.18=0.96 >= 0.8 (unsafe)
    safe_sp_1: { score: 55.0, matchups: { counter1: 42 } }, // severity=2 -> 2/3*0.18=0.12 < 0.8 (safe #1)
    safe_sp_2: { score: 54.0, matchups: {} }, // penalty=0 < 0.8 (safe #2)
    safe_sp_3: { score: 53.5, matchups: {} }, // safe, but limit is 2
    safe_s: { score: 53.0, matchups: {} }, // S tier, not S+
    counter1: { score: 52.0, matchups: {} },
    "Mr. P": { score: 57.0 },
    low_sample: { score: 99.0, sample_sufficient: false },
  },
}
const banFirstPick = computeBanSuggestions({
  metaData: banMeta,
  excludedList: ["mrp"],
  isFirstPickAllyBan: true,
  locale: "en",
})
assert.ok(!banFirstPick.some(b => b.name === "Mr. P"), "normalized exclusion removes Mr. P when mrp is banned")
assert.ok(!banFirstPick.some(b => b.name === "low_sample"), "low sample excluded")
assert.equal(banFirstPick.find(b => b.name === "risky_sp").firstPickCandidate, false)
assert.equal(banFirstPick.find(b => b.name === "safe_sp_1").firstPickCandidate, true)
assert.equal(banFirstPick.find(b => b.name === "safe_sp_2").firstPickCandidate, true)
assert.equal(banFirstPick.find(b => b.name === "safe_sp_3").firstPickCandidate, false)
assert.equal(banFirstPick.find(b => b.name === "safe_s").firstPickCandidate, false)

const banSecondOrEnemy = computeBanSuggestions({
  metaData: banMeta,
  excludedList: ["mrp"],
  isFirstPickAllyBan: false,
  locale: "en",
})
assert.ok(banSecondOrEnemy.every(b => b.firstPickCandidate === false), "no first-pick targets when isFirstPickAllyBan=false")

// 8. computeDraftPrediction strict symmetry & formatting
const symMeta = {
  characters: {
    a1: { score: 53.2, adjusted_win_rate: 54.0, matchups: { b1: 58.0, b2: 43.0 }, synergies: { a2: { lift: 3.4 }, a3: { lift: -1.1 } } },
    a2: { score: 51.4, adjusted_win_rate: 51.5, matchups: { b3: 61.0 }, synergies: { a3: { lift: 1.5 } } },
    a3: { score: 49.8, adjusted_win_rate: 49.0, matchups: {} },
    b1: { score: 52.0, adjusted_win_rate: 52.5, matchups: { a2: 48.0 }, synergies: { b2: { lift: 2.0 } } },
    b2: { score: 50.1, adjusted_win_rate: 50.0, matchups: {}, synergies: { b3: { lift: 0.4 } } },
    b3: { score: 48.7, adjusted_win_rate: 47.2, matchups: { a1: 45.0 } },
  },
}
const predAB = computeDraftPrediction({ metaData: symMeta, allyPicks: ["a1", "a2", "a3"], enemyPicks: ["b1", "b2", "b3"] })
const predBA = computeDraftPrediction({ metaData: symMeta, allyPicks: ["b1", "b2", "b3"], enemyPicks: ["a1", "a2", "a3"] })
assert.equal(predAB.winRate + predBA.winRate, 100, "winRate must be strictly symmetric")
assert.equal(predAB.matchupAdvantage, -predBA.matchupAdvantage, "matchupAdvantage must be strictly antisymmetric")
assert.equal(predAB.allyEnvAvg, predBA.enemyEnvAvg)
assert.equal(predAB.enemyEnvAvg, predBA.allyEnvAvg)
assert.ok(Math.abs(predAB.allySynergyAvg - (3.4 - 1.1 + 1.5) / 3) < 1e-12)

// Also test exact mirror / logit extreme clamping [5, 95]
const extremeMeta = {
  characters: {
    x1: { score: 70, adjusted_win_rate: 70, matchups: { y1: 90 } },
    y1: { score: 30, adjusted_win_rate: 30 },
  },
}
const extXY = computeDraftPrediction({ metaData: extremeMeta, allyPicks: ["x1"], enemyPicks: ["y1"] })
const extYX = computeDraftPrediction({ metaData: extremeMeta, allyPicks: ["y1"], enemyPicks: ["x1"] })
assert.equal(extXY.winRate, 95)
assert.equal(extYX.winRate, 5)
assert.equal(extXY.winRate + extYX.winRate, 100)

// expectedMatchupWinRate clamping and antisymmetry
assert.ok(Math.abs(expectedMatchupWinRate(50, 50) - 50) < 1e-12)
assert.equal(expectedMatchupWinRate(100, 0), expectedMatchupWinRate(99, 1))
assert.equal(expectedMatchupWinRate(Number.NaN, 50), 50)
assert.equal(expectedMatchupWinRate(62, 41) + expectedMatchupWinRate(41, 62), 100)

// formatSignedPercentagePoints
assert.equal(formatSignedPercentagePoints(-0.01), "+0.0%")
assert.equal(formatSignedPercentagePoints(-0.049), "+0.0%")
assert.equal(formatSignedPercentagePoints(-0.05), "-0.1%")
assert.equal(formatSignedPercentagePoints(0), "+0.0%")
assert.equal(formatSignedPercentagePoints(Number.NaN), "+0.0%")
assert.equal(formatSignedPercentagePoints(2.34), "+2.3%")

// resolveTurnPicks preserved
assert.deepEqual(resolveTurnPicks("red", ["b1"], ["r1", "r2"]), {
  turnAllyPicks: ["r1", "r2"],
  turnEnemyPicks: ["b1"],
})

// 9. Edge cases: empty teams, null/empty metaData, NaN/null numeric inputs
assert.deepEqual(computeBanSuggestions({ metaData: null, excludedList: [], isFirstPickAllyBan: true }), [])
assert.deepEqual(computePickSuggestions({ metaData: {}, turnAllyPicks: [], turnEnemyPicks: [], excludedList: [] }), [])
assert.deepEqual(computeDraftPrediction({ metaData: null, allyPicks: [], enemyPicks: [] }), {
  winRate: 50,
  allyEnvAvg: 50.0,
  enemyEnvAvg: 50.0,
  matchupAdvantage: 0.0,
  allySynergyAvg: 0.0,
})
assert.deepEqual(computeDraftPrediction({ metaData: symMeta, allyPicks: [], enemyPicks: [] }), {
  winRate: 50,
  allyEnvAvg: 50.0,
  enemyEnvAvg: 50.0,
  matchupAdvantage: 0.0,
  allySynergyAvg: 0.0,
})
const dirtyMeta = {
  tiers: { "S+": ["ok"], "N/A": ["bad"], badType: "not-an-array" },
  characters: {
    ok: {
      score: Number.NaN,
      mode_score: Number.POSITIVE_INFINITY,
      adjusted_win_rate: null,
      win_rate: Number.NaN,
      matchups: { other: null },
      synergies: { other: { lift: Number.NaN } },
    },
    other: { score: null },
  },
}
const dirtyRecs = computePickSuggestions({
  metaData: dirtyMeta,
  turnAllyPicks: ["other"],
  turnEnemyPicks: ["other"],
  excludedList: [],
})
assert.equal(dirtyRecs.length, 1)
assert.equal(dirtyRecs[0].name, "ok")
assert.equal(dirtyRecs[0].baseScore, 50.0)
assert.equal(dirtyRecs[0].modeScore, 50.0)
assert.equal(dirtyRecs[0].counterScore, 50.0)
assert.equal(dirtyRecs[0].synScore, 50.0)
assert.equal(Number.isFinite(dirtyRecs[0].score), true)
assert.equal(resolveTier(dirtyMeta, "ok", dirtyMeta.characters.ok, "map"), "S+")
assert.equal(resolveTier(dirtyMeta, "bad", null, "map"), null)
assert.equal(resolveTier(dirtyMeta, "ok", { map_tier: null }, "map"), null)
assert.equal(resolveTier(dirtyMeta, "ok", { mode_tier: "S+" }, "mode"), "S+")
assert.equal(resolveTier(dirtyMeta, "ok", {}, "mode"), null)
assert.equal(buildTierLookup(dirtyMeta.tiers).get("bad"), undefined)

// Tie-breaking is lexicographical ascending by name
const tieMeta = {
  characters: {
    zeta: { score: 52.0 },
    alpha: { score: 52.0 },
    beta: { score: 52.0 },
  },
}
assert.deepEqual(
  computePickSuggestions({ metaData: tieMeta, turnAllyPicks: [], turnEnemyPicks: [], excludedList: [] }).map(r => r.name),
  ["alpha", "beta", "zeta"],
)
assert.deepEqual(
  computeBanSuggestions({ metaData: tieMeta, excludedList: [], isFirstPickAllyBan: false }).map(r => r.name),
  ["alpha", "beta", "zeta"],
)

// Component source invariants for companion-view.tsx
const companionSource = await readFile("src/app/companion/companion-view.tsx", "utf8")
assert.ok(!companionSource.includes("const WEIGHTS ="), "Unused WEIGHTS constant must be removed")
assert.ok(companionSource.includes("resolveTurnPicks(currentTurnTeam, bluePicks, redPicks)"), "Literal resolveTurnPicks call must stay")
assert.ok(companionSource.includes("computeBanSuggestions("))
assert.ok(companionSource.includes("computePickSuggestions("))
assert.ok(companionSource.includes("computeDraftPrediction("))
assert.ok(companionSource.includes("isCharInList("))
assert.ok(companionSource.includes("Enter Enemy Bans"))
assert.ok(companionSource.includes("相手 BAN の入力"))
assert.ok(companionSource.includes("Enter Enemy Pick"))
assert.ok(companionSource.includes("相手 Pick の入力"))
assert.ok(!companionSource.includes("Likely Enemy Picks"))
assert.ok(!companionSource.includes("相手の有力 Pick 候補"))
assert.ok(!companionSource.includes("Likely Enemy Bans"))
assert.ok(!companionSource.includes("相手の有力 BAN 候補"))
assert.ok(companionSource.includes("First-Pick Target (Consider Leaving Open)"))
assert.ok(companionSource.includes("先攻1st Pick候補（残す選択肢あり）"))
assert.ok(companionSource.includes("formatSignedPercentagePoints(predictionStats.allySynergyAvg)"))

console.log("PASS: companion-logic scoring, weights, penalties, badges, symmetry, edge cases and component invariants verified")
