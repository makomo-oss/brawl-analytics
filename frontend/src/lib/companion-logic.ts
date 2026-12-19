import type { Locale } from "./i18n"

export type DraftTeam = "blue" | "red"

export interface DraftWeights {
  W_map: number
  W_mode: number
  W_counter: number
  W_syn: number
}

export interface DraftSynergyEntry {
  lift?: number | null
  win_rate?: number | null
  matches?: number | null
}

export interface DraftCharStats {
  score?: number | null
  mode_score?: number | null
  map_tier?: string | null
  mode_tier?: string | null
  adjusted_win_rate?: number | null
  win_rate?: number | null
  sample_sufficient?: boolean
  matchups?: Record<string, number | null | undefined> | null
  synergies?: Record<string, DraftSynergyEntry | null | undefined> | null
  [key: string]: unknown
}

export interface DraftMetaData {
  characters?: Record<string, DraftCharStats | null | undefined> | null
  tiers?: Record<string, string[] | null | undefined> | null
  [key: string]: unknown
}

export interface PickSuggestionBadge {
  label: string
  type: "counter" | "synergy" | "map" | "mode" | "general"
}

export interface BanSuggestion {
  name: string
  score: number
  reason: string
  type: "ban"
  firstPickCandidate: boolean
}

export interface PickSuggestion {
  name: string
  score: number
  badges: PickSuggestionBadge[]
  type: "pick"
  baseScore: number
  modeScore: number
  counterScore: number
  synScore: number
  blindPickPenalty: number
  bestCounterWr: number | null
  bestSynergyLift: number | null
}

export interface DraftPrediction {
  winRate: number
  allyEnvAvg: number
  enemyEnvAvg: number
  matchupAdvantage: number
  allySynergyAvg: number
}

export const PAIR_SCALE = 0.5
export const PAIR_CAP = 12.0
export const HARD_COUNTER_THRESHOLD = 44.0
export const HARD_LOSS_EDGE_THRESHOLD = -4.0
export const HARD_LOSS_PENALTY_WEIGHT = 0.5
export const BLIND_PICK_TOP_THREATS = 15
export const BLIND_PICK_WORST_COUNT = 3
export const BLIND_PICK_PENALTY_WEIGHT = 0.18
export const BLIND_PICK_PENALTY_CAP = 2.5

const FIRST_PICK_BAN_CANDIDATE_LIMIT = 2
const FIRST_PICK_SAFE_PENALTY_THRESHOLD = 0.8
const SUGGESTION_LIMIT = 10

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

function compareAsc(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function buildCharStatsByNorm(metaData: DraftMetaData | null | undefined): Map<string, DraftCharStats> {
  const byNorm = new Map<string, DraftCharStats>()
  const chars = metaData?.characters
  if (!chars || typeof chars !== "object") return byNorm
  for (const [k, v] of Object.entries(chars)) {
    if (!v || typeof v !== "object") continue
    const norm = normalizeBrawlerId(k)
    if (norm && !byNorm.has(norm)) byNorm.set(norm, v)
  }
  return byNorm
}

function lookupCharStats(
  metaData: DraftMetaData | null | undefined,
  byNorm: Map<string, DraftCharStats>,
  charId: string,
): DraftCharStats | null {
  const chars = metaData?.characters
  if (!chars || typeof chars !== "object" || !charId) return null
  if (Object.hasOwn(chars, charId)) {
    const exact = chars[charId]
    if (exact && typeof exact === "object") return exact
  }
  const norm = normalizeBrawlerId(charId)
  return norm ? (byNorm.get(norm) ?? null) : null
}

function lookupMatchupWinRate(
  metaData: DraftMetaData | null | undefined,
  byNorm: Map<string, DraftCharStats>,
  myChar: string,
  enemyChar: string,
): number | null {
  const normMy = normalizeBrawlerId(myChar)
  const normEnemy = normalizeBrawlerId(enemyChar)
  if (!normMy || !normEnemy) return null
  const myStats = lookupCharStats(metaData, byNorm, myChar)
  const enemyStats = lookupCharStats(metaData, byNorm, enemyChar)

  if (myStats?.matchups && typeof myStats.matchups === "object" && Object.hasOwn(myStats.matchups, normEnemy)) {
    const val = myStats.matchups[normEnemy]
    if (typeof val === "number" && Number.isFinite(val)) return val
  }
  if (enemyStats?.matchups && typeof enemyStats.matchups === "object" && Object.hasOwn(enemyStats.matchups, normMy)) {
    const val = enemyStats.matchups[normMy]
    if (typeof val === "number" && Number.isFinite(val)) return 100.0 - val
  }
  return null
}

function lookupPairSynergyLift(
  metaData: DraftMetaData | null | undefined,
  byNorm: Map<string, DraftCharStats>,
  myChar: string,
  allyChar: string,
): number | null {
  const normMy = normalizeBrawlerId(myChar)
  const normAlly = normalizeBrawlerId(allyChar)
  if (!normMy || !normAlly) return null
  const myStats = lookupCharStats(metaData, byNorm, myChar)
  const allyStats = lookupCharStats(metaData, byNorm, allyChar)

  if (myStats?.synergies && typeof myStats.synergies === "object" && Object.hasOwn(myStats.synergies, normAlly)) {
    const val = myStats.synergies[normAlly]?.lift
    if (typeof val === "number" && Number.isFinite(val)) return val
  }
  if (allyStats?.synergies && typeof allyStats.synergies === "object" && Object.hasOwn(allyStats.synergies, normMy)) {
    const val = allyStats.synergies[normMy]?.lift
    if (typeof val === "number" && Number.isFinite(val)) return val
  }
  return null
}

function computeAveragePairSynergy(
  metaData: DraftMetaData | null | undefined,
  byNorm: Map<string, DraftCharStats>,
  picks: string[],
): number {
  if (picks.length < 2) return 0.0
  let total = 0.0
  let count = 0
  for (let i = 0; i < picks.length; i++) {
    for (let j = i + 1; j < picks.length; j++) {
      total += lookupPairSynergyLift(metaData, byNorm, picks[i], picks[j]) ?? 0.0
      count += 1
    }
  }
  const avg = count > 0 ? total / count : 0.0
  return avg === 0 ? 0 : avg
}

/**
 * Resolve ally and enemy picks from the perspective of the team currently picking.
 */
export function resolveTurnPicks(
  currentTurnTeam: DraftTeam,
  bluePicks: string[],
  redPicks: string[],
): { turnAllyPicks: string[]; turnEnemyPicks: string[] } {
  return currentTurnTeam === "blue"
    ? { turnAllyPicks: bluePicks, turnEnemyPicks: redPicks }
    : { turnAllyPicks: redPicks, turnEnemyPicks: bluePicks }
}

/**
 * Format an already-percentage-point advantage value (e.g. +5.0 for 55% avg win rate)
 * without rescaling or producing "-0.0%".
 */
export function formatSignedPercentagePoints(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  const normalized = Math.abs(safe) < 0.05 ? 0 : safe
  return normalized >= 0 ? `+${normalized.toFixed(1)}%` : `${normalized.toFixed(1)}%`
}

/**
 * Normalize a brawler identifier by trimming, lowercasing, and removing
 * whitespace, underscores, hyphens, ampersands, and dots.
 */
export function normalizeBrawlerId(id: string): string {
  if (!id || typeof id !== "string") return ""
  return id.trim().toLowerCase().replace(/[\s_\-&.]/g, "")
}

export function isCharInList(charName: string, list: string[]): boolean {
  const norm = normalizeBrawlerId(charName)
  if (!norm) return false
  return list.some(item => normalizeBrawlerId(item) === norm)
}

/**
 * Build a normalized brawler-id -> tier lookup map from an API tiers object.
 */
export function buildTierLookup(tiers: DraftMetaData["tiers"]): Map<string, string> {
  const lookup = new Map<string, string>()
  if (!tiers || typeof tiers !== "object") return lookup
  for (const [tier, names] of Object.entries(tiers)) {
    if (tier === "N/A" || !Array.isArray(names)) continue
    for (const name of names) {
      if (typeof name !== "string") continue
      const norm = normalizeBrawlerId(name)
      if (norm && !lookup.has(norm)) lookup.set(norm, tier)
    }
  }
  return lookup
}

/**
 * Dynamic 4-axis draft weights matching backend recommender.py 1:1.
 * Every row sums to 1.00.
 */
export function getDraftWeights(allyCount: number, enemyCount: number): DraftWeights {
  if (enemyCount <= 0) {
    if (allyCount <= 0) return { W_map: 0.90, W_mode: 0.10, W_counter: 0.00, W_syn: 0.00 }
    if (allyCount === 1) return { W_map: 0.65, W_mode: 0.10, W_counter: 0.00, W_syn: 0.25 }
    return { W_map: 0.55, W_mode: 0.10, W_counter: 0.00, W_syn: 0.35 }
  }
  if (enemyCount === 1) {
    if (allyCount <= 0) return { W_map: 0.50, W_mode: 0.10, W_counter: 0.40, W_syn: 0.00 }
    return { W_map: 0.40, W_mode: 0.10, W_counter: 0.30, W_syn: 0.20 }
  }
  if (enemyCount === 2) {
    if (allyCount <= 0) return { W_map: 0.35, W_mode: 0.05, W_counter: 0.60, W_syn: 0.00 }
    return { W_map: 0.30, W_mode: 0.05, W_counter: 0.40, W_syn: 0.25 }
  }
  if (allyCount <= 0) return { W_map: 0.25, W_mode: 0.05, W_counter: 0.70, W_syn: 0.00 }
  return { W_map: 0.15, W_mode: 0.05, W_counter: 0.55, W_syn: 0.25 }
}

/**
 * Expected head-to-head win rate (%) from baseline win rates via logit difference.
 * Uses 50 + 50 * tanh(d / 2) for exact antisymmetry around 50.0.
 */
export function expectedMatchupWinRate(myWr: number, enemyWr: number): number {
  const pA = clamp(finiteOr(myWr, 50.0), 1.0, 99.0) / 100.0
  const pE = clamp(finiteOr(enemyWr, 50.0), 1.0, 99.0) / 100.0
  const logitA = Math.log(pA / (1.0 - pA))
  const logitE = Math.log(pE / (1.0 - pE))
  return 50.0 + 50.0 * Math.tanh((logitA - logitE) / 2.0)
}

export function getCharStats(metaData: DraftMetaData | null | undefined, charId: string): DraftCharStats | null {
  return lookupCharStats(metaData, buildCharStatsByNorm(metaData), charId)
}

/**
 * Bidirectional direct matchup lookup from matchups only.
 * Never falls back to kamo/tenteki summary lists.
 */
export function getMatchupWinRate(
  metaData: DraftMetaData | null | undefined,
  myChar: string,
  enemyChar: string,
): number | null {
  return lookupMatchupWinRate(metaData, buildCharStatsByNorm(metaData), myChar, enemyChar)
}

/**
 * Bidirectional ally synergy lift lookup from synergies only.
 */
export function getPairSynergyLift(
  metaData: DraftMetaData | null | undefined,
  myChar: string,
  allyChar: string,
): number | null {
  return lookupPairSynergyLift(metaData, buildCharStatsByNorm(metaData), myChar, allyChar)
}

export function resolveTier(
  metaData: DraftMetaData | null | undefined,
  charName: string,
  stats: DraftCharStats | null | undefined,
  kind: "map" | "mode",
): string | null {
  if (kind === "mode") {
    if (stats && Object.hasOwn(stats, "mode_tier") && stats.mode_tier !== undefined) {
      return typeof stats.mode_tier === "string" && stats.mode_tier !== "N/A" ? stats.mode_tier : null
    }
    return null
  }
  if (stats && Object.hasOwn(stats, "map_tier") && stats.map_tier !== undefined) {
    return typeof stats.map_tier === "string" && stats.map_tier !== "N/A" ? stats.map_tier : null
  }
  const norm = normalizeBrawlerId(charName)
  if (!norm) return null
  return buildTierLookup(metaData?.tiers).get(norm) ?? null
}

function computeBlindPickPenaltyWithContext(
  metaData: DraftMetaData | null | undefined,
  byNorm: Map<string, DraftCharStats>,
  openMetaThreats: Array<{ id: string; norm: string }>,
  charName: string,
  remainingEnemyPicks: number,
): number {
  if (!metaData?.characters || !Number.isFinite(remainingEnemyPicks) || remainingEnemyPicks <= 0) return 0
  const normChar = normalizeBrawlerId(charName)
  if (!normChar) return 0

  const severities: number[] = []
  for (const threat of openMetaThreats) {
    if (threat.norm === normChar) continue
    const wr = lookupMatchupWinRate(metaData, byNorm, charName, threat.id)
    if (wr !== null && wr < HARD_COUNTER_THRESHOLD) {
      severities.push(HARD_COUNTER_THRESHOLD - wr)
    }
  }
  if (severities.length === 0) return 0

  severities.sort((a, b) => b - a)
  const topWorst = severities.slice(0, BLIND_PICK_WORST_COUNT)
  const worstSeverity = topWorst.reduce((sum, v) => sum + v, 0) / BLIND_PICK_WORST_COUNT
  const exposureFactor = remainingEnemyPicks / 3.0
  return Math.min(BLIND_PICK_PENALTY_CAP, worstSeverity * BLIND_PICK_PENALTY_WEIGHT * exposureFactor)
}

function collectOpenMetaThreats(
  metaData: DraftMetaData | null | undefined,
  excludedNormSet: Set<string>,
): Array<{ id: string; norm: string }> {
  const chars = metaData?.characters
  if (!chars || typeof chars !== "object") return []
  const candidates: Array<{ id: string; norm: string; score: number }> = []
  for (const [id, stats] of Object.entries(chars)) {
    if (!stats || typeof stats !== "object" || stats.sample_sufficient === false) continue
    const norm = normalizeBrawlerId(id)
    if (!norm || excludedNormSet.has(norm)) continue
    candidates.push({ id, norm, score: finiteOr(stats.score, 50.0) })
  }
  candidates.sort((a, b) => b.score - a.score || compareAsc(a.id, b.id))
  return candidates.slice(0, BLIND_PICK_TOP_THREATS).map(({ id, norm }) => ({ id, norm }))
}

export function computeBlindPickPenalty(
  metaData: DraftMetaData | null | undefined,
  charName: string,
  excludedNormSet: Set<string>,
  remainingEnemyPicks: number,
): number {
  if (!metaData?.characters || !Number.isFinite(remainingEnemyPicks) || remainingEnemyPicks <= 0) return 0
  const byNorm = buildCharStatsByNorm(metaData)
  const openMetaThreats = collectOpenMetaThreats(metaData, excludedNormSet)
  return computeBlindPickPenaltyWithContext(metaData, byNorm, openMetaThreats, charName, remainingEnemyPicks)
}

export function computeBanSuggestions({
  metaData,
  excludedList,
  isFirstPickAllyBan,
  locale = "ja",
}: {
  metaData: DraftMetaData | null | undefined
  excludedList: string[]
  isFirstPickAllyBan: boolean
  locale?: Locale
}): BanSuggestion[] {
  const chars = metaData?.characters
  if (!chars || typeof chars !== "object") return []
  const isEn = locale === "en"
  const excludedNormSet = new Set(excludedList.map(normalizeBrawlerId).filter(Boolean))
  const candidates: Array<{ name: string; score: number; stats: DraftCharStats }> = []

  for (const [name, stats] of Object.entries(chars)) {
    if (!stats || typeof stats !== "object" || stats.sample_sufficient === false) continue
    const norm = normalizeBrawlerId(name)
    if (!norm || excludedNormSet.has(norm)) continue
    candidates.push({ name, score: finiteOr(stats.score, 50.0), stats })
  }

  candidates.sort((a, b) => b.score - a.score || compareAsc(a.name, b.name))
  const top = candidates.slice(0, SUGGESTION_LIMIT)
  const byNorm = isFirstPickAllyBan ? buildCharStatsByNorm(metaData) : new Map<string, DraftCharStats>()
  const openMetaThreats = isFirstPickAllyBan ? collectOpenMetaThreats(metaData, excludedNormSet) : []
  const tierLookup = isFirstPickAllyBan ? buildTierLookup(metaData?.tiers) : new Map<string, string>()

  let markedCount = 0
  return top.map(({ name, score, stats }) => {
    let firstPickCandidate = false
    if (isFirstPickAllyBan && markedCount < FIRST_PICK_BAN_CANDIDATE_LIMIT) {
      const hasExplicitMapTier = Object.hasOwn(stats, "map_tier") && stats.map_tier !== undefined
      const mapTier = hasExplicitMapTier
        ? (typeof stats.map_tier === "string" && stats.map_tier !== "N/A" ? stats.map_tier : null)
        : (tierLookup.get(normalizeBrawlerId(name)) ?? null)
      if (mapTier === "S+") {
        const penalty = computeBlindPickPenaltyWithContext(metaData, byNorm, openMetaThreats, name, 3)
        if (penalty < FIRST_PICK_SAFE_PENALTY_THRESHOLD) {
          firstPickCandidate = true
          markedCount += 1
        }
      }
    }
    return {
      name,
      score,
      reason: isEn ? "High Map Tier" : "マップTier高",
      type: "ban",
      firstPickCandidate,
    }
  })
}

export function computePickSuggestions({
  metaData,
  turnAllyPicks,
  turnEnemyPicks,
  excludedList,
  selectedMode = "",
  locale = "ja",
  getBrawlerName,
  translateMode,
}: {
  metaData: DraftMetaData | null | undefined
  turnAllyPicks: string[]
  turnEnemyPicks: string[]
  excludedList: string[]
  selectedMode?: string
  locale?: Locale
  getBrawlerName?: (id: string, locale: Locale) => string
  translateMode?: (mode: string, locale: Locale) => string
}): PickSuggestion[] {
  const chars = metaData?.characters
  if (!chars || typeof chars !== "object") return []
  const isEn = locale === "en"
  const byNorm = buildCharStatsByNorm(metaData)
  const tierLookup = buildTierLookup(metaData?.tiers)
  const excludedNormSet = new Set(
    [...excludedList, ...turnAllyPicks, ...turnEnemyPicks].map(normalizeBrawlerId).filter(Boolean),
  )
  const allyCount = turnAllyPicks.length
  const enemyCount = turnEnemyPicks.length
  const { W_map, W_mode, W_counter, W_syn } = getDraftWeights(allyCount, enemyCount)
  const remainingEnemyPicks = Math.max(0, 3 - enemyCount)
  const openMetaThreats = remainingEnemyPicks > 0 ? collectOpenMetaThreats(metaData, excludedNormSet) : []

  const enemyBaselines = turnEnemyPicks.map(enemy => {
    const enemyStats = lookupCharStats(metaData, byNorm, enemy)
    const enemyWr = clamp(
      finiteOr(enemyStats?.adjusted_win_rate, finiteOr(enemyStats?.win_rate, 50.0)),
      1.0,
      99.0,
    )
    return { enemy, baselineVsEnemy: 100.0 - enemyWr }
  })

  const results: PickSuggestion[] = []
  for (const [name, stats] of Object.entries(chars)) {
    if (!stats || typeof stats !== "object" || stats.sample_sufficient === false) continue
    const norm = normalizeBrawlerId(name)
    if (!norm || excludedNormSet.has(norm)) continue

    const S_map = finiteOr(stats.score, 50.0)
    const S_mode = typeof stats.mode_score === "number" && Number.isFinite(stats.mode_score)
      ? stats.mode_score
      : S_map

    let S_counter = 50.0
    let bestCounterName = ""
    let bestCounterWr: number | null = null
    let bestCounterEdge = -Infinity

    if (enemyCount > 0) {
      let totalEdge = 0.0
      let totalHardPenalty = 0.0
      for (const { enemy, baselineVsEnemy } of enemyBaselines) {
        const wr = lookupMatchupWinRate(metaData, byNorm, name, enemy)
        if (wr !== null) {
          const edge = wr - baselineVsEnemy
          const hardPenalty = wr < HARD_COUNTER_THRESHOLD && edge < HARD_LOSS_EDGE_THRESHOLD
            ? (HARD_COUNTER_THRESHOLD - wr) * HARD_LOSS_PENALTY_WEIGHT
            : 0.0
          totalEdge += edge
          totalHardPenalty += hardPenalty
          if (bestCounterWr === null || edge > bestCounterEdge || (edge === bestCounterEdge && wr > bestCounterWr)) {
            bestCounterEdge = edge
            bestCounterWr = wr
            bestCounterName = enemy
          }
        }
      }
      const avgEdge = totalEdge / enemyCount
      const avgHardPenalty = totalHardPenalty / enemyCount
      S_counter = 50.0 + clamp((avgEdge - avgHardPenalty) * PAIR_SCALE, -PAIR_CAP, PAIR_CAP)
    }

    let S_syn = 50.0
    let bestSynergyAlly = ""
    let bestSynergyLift: number | null = null

    if (allyCount > 0) {
      let totalLift = 0.0
      for (const ally of turnAllyPicks) {
        const lift = lookupPairSynergyLift(metaData, byNorm, name, ally)
        totalLift += lift ?? 0.0
        if (lift !== null && (bestSynergyLift === null || lift > bestSynergyLift)) {
          bestSynergyLift = lift
          bestSynergyAlly = ally
        }
      }
      const avgLift = totalLift / allyCount
      S_syn = 50.0 + clamp(avgLift * PAIR_SCALE, -PAIR_CAP, PAIR_CAP)
    }

    const blindPickPenalty = computeBlindPickPenaltyWithContext(
      metaData,
      byNorm,
      openMetaThreats,
      name,
      remainingEnemyPicks,
    )
    const finalScore = (W_map * S_map) + (W_mode * S_mode) + (W_counter * S_counter) + (W_syn * S_syn) - blindPickPenalty

    const badges: PickSuggestionBadge[] = []

    if (bestCounterName && bestCounterWr !== null && bestCounterEdge > 0) {
      const enemyLabel = getBrawlerName ? getBrawlerName(bestCounterName, locale) : bestCounterName
      if (bestCounterWr >= 62.0 && bestCounterEdge >= 6.0) {
        badges.push({
          label: isEn
            ? `🔥 Hard Counter to ${enemyLabel} (${bestCounterWr.toFixed(0)}%)`
            : `🔥 ${enemyLabel}を完封 (${bestCounterWr.toFixed(0)}%)`,
          type: "counter",
        })
      } else if (bestCounterWr >= 55.0 && bestCounterEdge >= 2.0) {
        badges.push({
          label: isEn
            ? `⚔️ Counters ${enemyLabel} (${bestCounterWr.toFixed(0)}%)`
            : `⚔️ ${enemyLabel}に有利 (${bestCounterWr.toFixed(0)}%)`,
          type: "counter",
        })
      }
    }

    if (bestSynergyAlly && bestSynergyLift !== null) {
      const allyLabel = getBrawlerName ? getBrawlerName(bestSynergyAlly, locale) : bestSynergyAlly
      if (bestSynergyLift >= 5.0) {
        badges.push({
          label: isEn
            ? `⚡ Elite Synergy w/ ${allyLabel} (+${bestSynergyLift.toFixed(1)}%)`
            : `⚡ ${allyLabel}と黄金連携 (+${bestSynergyLift.toFixed(1)}%)`,
          type: "synergy",
        })
      } else if (bestSynergyLift >= 2.5) {
        badges.push({
          label: isEn
            ? `🤝 Strong Synergy w/ ${allyLabel} (+${bestSynergyLift.toFixed(1)}%)`
            : `🤝 ${allyLabel}と好相性 (+${bestSynergyLift.toFixed(1)}%)`,
          type: "synergy",
        })
      }
    }

    const hasExplicitMapTier = Object.hasOwn(stats, "map_tier") && stats.map_tier !== undefined
    const mapTier = hasExplicitMapTier
      ? (typeof stats.map_tier === "string" && stats.map_tier !== "N/A" ? stats.map_tier : null)
      : (tierLookup.get(norm) ?? null)
    if (mapTier === "S+") {
      badges.push({ label: isEn ? "👑 Map S+ Tier" : "👑 マップS+ Tier", type: "map" })
    } else if (mapTier === "S") {
      badges.push({ label: isEn ? "🗺️ Top Map Pick" : "🗺️ マップ高適性", type: "map" })
    }

    const modeTier = resolveTier(metaData, name, stats, "mode")
    if ((modeTier === "S+" || modeTier === "S") && S_mode >= S_map + 1.0) {
      const modeLabel = translateMode ? translateMode(selectedMode, locale) : selectedMode
      badges.push({
        label: isEn ? `🎯 ${modeLabel} Specialist` : `🎯 ${modeLabel}特化`,
        type: "mode",
      })
    }

    if (badges.length === 0) {
      badges.push({ label: isEn ? "Safe Pick" : "安定ピック", type: "general" })
    }

    results.push({
      name,
      score: finalScore,
      badges,
      type: "pick",
      baseScore: S_map,
      modeScore: S_mode,
      counterScore: S_counter,
      synScore: S_syn,
      blindPickPenalty,
      bestCounterWr,
      bestSynergyLift,
    })
  }

  results.sort((a, b) => b.score - a.score || compareAsc(a.name, b.name))
  return results.slice(0, SUGGESTION_LIMIT)
}

export function computeDraftPrediction({
  metaData,
  allyPicks,
  enemyPicks,
}: {
  metaData: DraftMetaData | null | undefined
  allyPicks: string[]
  enemyPicks: string[]
}): DraftPrediction {
  if (!metaData?.characters || typeof metaData.characters !== "object") {
    return { winRate: 50, allyEnvAvg: 50.0, enemyEnvAvg: 50.0, matchupAdvantage: 0.0, allySynergyAvg: 0.0 }
  }
  const byNorm = buildCharStatsByNorm(metaData)

  let allyEnvTotal = 0.0
  for (const c of allyPicks) {
    allyEnvTotal += finiteOr(lookupCharStats(metaData, byNorm, c)?.score, 50.0)
  }
  let enemyEnvTotal = 0.0
  for (const c of enemyPicks) {
    enemyEnvTotal += finiteOr(lookupCharStats(metaData, byNorm, c)?.score, 50.0)
  }

  const allyEnvAvg = allyPicks.length > 0 ? allyEnvTotal / allyPicks.length : 50.0
  const enemyEnvAvg = enemyPicks.length > 0 ? enemyEnvTotal / enemyPicks.length : 50.0
  const envAvgDiff = allyEnvAvg - enemyEnvAvg

  const pairCount = allyPicks.length * enemyPicks.length
  let matchupAdvantage = 0.0
  let matchupLiftAvg = 0.0
  if (pairCount > 0) {
    let matchupAdvantageSum = 0.0
    let matchupLiftSum = 0.0
    for (const a of allyPicks) {
      const statsA = lookupCharStats(metaData, byNorm, a)
      const wrA = finiteOr(statsA?.adjusted_win_rate, finiteOr(statsA?.win_rate, 50.0))
      for (const e of enemyPicks) {
        const statsE = lookupCharStats(metaData, byNorm, e)
        const wrE = finiteOr(statsE?.adjusted_win_rate, finiteOr(statsE?.win_rate, 50.0))
        const expWr = expectedMatchupWinRate(wrA, wrE)
        const wr = lookupMatchupWinRate(metaData, byNorm, a, e)
        matchupAdvantageSum += (wr ?? expWr) - 50.0
        matchupLiftSum += wr !== null ? (wr - expWr) : 0.0
      }
    }
    matchupAdvantage = matchupAdvantageSum / pairCount
    matchupLiftAvg = matchupLiftSum / pairCount
    if (matchupAdvantage === 0) matchupAdvantage = 0
  }

  const allySynergyAvg = computeAveragePairSynergy(metaData, byNorm, allyPicks)
  const enemySynergyAvg = computeAveragePairSynergy(metaData, byNorm, enemyPicks)
  const synAvgDiff = allySynergyAvg - enemySynergyAvg

  const totalAdvantage = (envAvgDiff * 0.45) + (matchupLiftAvg * PAIR_SCALE * 0.35) + (synAvgDiff * PAIR_SCALE * 0.20)
  const p = 1.0 / (1.0 + Math.exp(-0.35 * totalAdvantage))
  const rawPct = totalAdvantage >= 0 ? Math.round(p * 100) : 100 - Math.round((1.0 - p) * 100)
  const winRate = clamp(rawPct, 5, 95)

  return {
    winRate,
    allyEnvAvg,
    enemyEnvAvg,
    matchupAdvantage,
    allySynergyAvg,
  }
}
