// Answer-first summaries built only from validated aggregate data. Every
// function returns null when the data cannot support a truthful sentence;
// callers then omit the block and fall back to static copy.
import type { TierListData } from "./tier-data"
import type { BrawlerPageData, Cohort } from "./brawler-page-data"
import type { ConditionPageData } from "./condition-pages"
import type { InitialMatchups } from "./matchup-preview"
import { getBrawlerInfo, getBrawlerRarity } from "./brawlers"
import { rarityLabelById, rarityNames } from "./brawler-directory"
import { brawlerSlug } from "./brawler-paths"
import { jstDate, type JstDate } from "./dates"
import { translateMap, translateMode } from "./translations"
import type { Locale } from "./i18n"

export const COHORT_LABEL: Record<Cohort, string> = { global: "全体", gachi: "ガチバトル（エリート以上）" }
export const COHORT_LABEL_EN: Record<Cohort, string> = { global: "All Matches", gachi: "Ranked (Mythic+)" }
export function cohortLabel(cohort: Cohort, locale: Locale = "ja"): string {
  return locale === "en" ? COHORT_LABEL_EN[cohort] : COHORT_LABEL[cohort]
}

export interface RankedRow { id: string; name: string; slug: string; tier: string; rank: number; winRate: number; useRate: number; matches: number }
export interface PickupMatchup { name: string; slug: string; winRate: number }
export interface TierPickup extends RankedRow {
  imageUrl: string
  gachiTier: string | null
  gachiWinRate: number | null
  favorable: PickupMatchup[]
  counters: PickupMatchup[]
}
export interface RarityStrongest {
  rarityId: number
  rarityLabel: string
  brawler: RankedRow & { imageUrl: string }
}
export interface ContentSummary { date: JstDate; text: string }
export interface TierSummary extends ContentSummary { cohort: Cohort; windowDays: number; analyzedMatches: number; top: RankedRow[] }

const finite = (...values: unknown[]) => values.every(value => typeof value === "number" && Number.isFinite(value))
const pct = (value: number, digits = 1) => `${value.toFixed(digits)}%`
const count = (value: number, locale: Locale = "ja") => value.toLocaleString(locale === "en" ? "en-US" : "ja-JP")

export function rankedRows(
  data: TierListData | null | undefined,
  nameOf?: (id: string) => string,
  locale: Locale = "ja",
): RankedRow[] {
  const resolveName = nameOf ?? ((id: string) => getBrawlerInfo(id, locale).name)
  if (!data?.tiers || !data.characters) return []
  const tierOf = new Map<string, string>()
  for (const [tier, ids] of Object.entries(data.tiers)) if (tier !== "N/A" && Array.isArray(ids)) ids.forEach(id => tierOf.set(id, tier))
  return Object.entries(data.characters).flatMap(([id, stats]) => {
    const rank = stats?.rank_position
    if (stats?.sample_sufficient !== true || !tierOf.has(id) || !finite(rank, stats.win_rate, stats.use_rate, stats.total_matches) || stats.total_matches <= 0) return []
    const name = resolveName(id)
    if (!name || name === "Unknown") return []
    return [{ id, name, slug: brawlerSlug(id), tier: tierOf.get(id)!, rank: rank as number, winRate: stats.win_rate, useRate: stats.use_rate, matches: stats.total_matches }]
  }).sort((a, b) => a.rank - b.rank || a.slug.localeCompare(b.slug))
}

export function tierSummary(
  data: TierListData | null | undefined,
  cohort: Cohort,
  nameOf?: (id: string) => string,
  scopeLabel?: string,
  locale: Locale = "ja",
): TierSummary | null {
  const date = jstDate(data?.updated_at, locale)
  const rows = rankedRows(data, nameOf, locale)
  const analyzedMatches = Number(data?.metrics?.analyzed_matches)
  const rawWindowDays = Number(data?.metrics?.analysis_window_days)
  const windowDays = Number.isFinite(rawWindowDays) && rawWindowDays > 0 ? rawWindowDays : 60
  if (!date || rows.length < 3 || !finite(analyzedMatches) || analyzedMatches <= 0) return null
  const [first, second, third] = rows
  const best = rows.reduce((a, b) => b.winRate > a.winRate ? b : a)
  const text = locale === "en"
    ? `As of ${date.long} (last ${windowDays} days, ${count(analyzedMatches, "en")} match records), the #1 ${scopeLabel || COHORT_LABEL_EN[cohort]} Brawler by Tier Score is ${first.name} (Tier ${first.tier}, ${pct(first.winRate)} WR), followed by #2 ${second.name} (Tier ${second.tier}, ${pct(second.winRate)} WR) and #3 ${third.name} (Tier ${third.tier}, ${pct(third.winRate)} WR).`
      + (best.id !== first.id ? ` The highest pure win rate among qualified Brawlers belongs to ${best.name} (${pct(best.winRate)}).` : "")
    : `${date.long}時点（直近${windowDays}日・${count(analyzedMatches)}件のプレイヤー戦績）の${scopeLabel || COHORT_LABEL[cohort]}Tierスコア1位は${first.name}（Tier ${first.tier}・勝率${pct(first.winRate)}）、2位は${second.name}（Tier ${second.tier}・勝率${pct(second.winRate)}）、3位は${third.name}（Tier ${third.tier}・勝率${pct(third.winRate)}）です。`
      + (best.id !== first.id ? `集計対象のうち勝率が最も高いのは${best.name}（${pct(best.winRate)}）です。` : "")
  return { date, text, cohort, windowDays, analyzedMatches, top: rows.slice(0, 10) }
}

// Data-driven Top 5 strongest-brawler breakdowns for /tier using only validated
// aggregate rows and preloaded matchup previews (never invented commentary).
export function tierTopPickups(
  globalData: TierListData | null | undefined,
  gachiData?: TierListData | null,
  matchups?: InitialMatchups | null,
  limit = 5,
  locale: Locale = "ja",
): TierPickup[] {
  const rows = rankedRows(globalData, undefined, locale).slice(0, limit)
  if (!rows.length) return []
  const gachiRows = new Map(rankedRows(gachiData, undefined, locale).map(row => [row.id, row]))
  const toPairs = (list: { brawler: string; win_rate: number; matches: number }[] | undefined): PickupMatchup[] => {
    if (!Array.isArray(list)) return []
    return list.flatMap(item => {
      if (!item?.brawler || !finite(item.win_rate)) return []
      const info = getBrawlerInfo(item.brawler, locale)
      if (!info.name || info.name === "Unknown") return []
      return [{ name: info.name, slug: brawlerSlug(item.brawler), winRate: item.win_rate }]
    }).slice(0, 2)
  }
  return rows.map(row => {
    const info = getBrawlerInfo(row.id, locale)
    const gachi = gachiRows.get(row.id)
    const preview = matchups?.global?.[row.id]
    return {
      ...row,
      imageUrl: info.imageUrl,
      gachiTier: gachi?.tier ?? null,
      gachiWinRate: gachi ? gachi.winRate : null,
      favorable: toPairs(preview?.kamo),
      counters: toPairs(preview?.tenteki),
    }
  })
}

// Strongest sample-sufficient brawler per rarity, ordered from highest rarity.
export function strongestByRarity(data: TierListData | null | undefined, locale: Locale = "ja"): RarityStrongest[] {
  const rows = rankedRows(data, undefined, locale)
  if (!rows.length) return []
  const bestByRarity = new Map<number, RankedRow>()
  for (const row of rows) {
    const rarity = getBrawlerRarity(row.id)
    if (!rarity || !Object.hasOwn(rarityNames, rarity.id)) continue
    if (!bestByRarity.has(rarity.id)) bestByRarity.set(rarity.id, row)
  }
  return [...bestByRarity.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rarityId, row]) => ({
      rarityId,
      rarityLabel: rarityLabelById(rarityId, undefined, locale),
      brawler: { ...row, imageUrl: getBrawlerInfo(row.id, locale).imageUrl },
    }))
}

// The cohort a character summary describes: global when it has a judged
// tier, otherwise gachi. Never mixes the two.
export function summaryCohort(data: BrawlerPageData): Cohort | null {
  return (["global", "gachi"] as const).find(type => data.cohorts[type].stats?.sample_sufficient === true && data.cohorts[type].tier !== "N/A") || null
}

export function brawlerSummary(data: BrawlerPageData, locale: Locale = "ja"): ContentSummary | null {
  const type = summaryCohort(data)
  if (!type) return null
  const cohort = data.cohorts[type]
  const stats = cohort.stats!
  const date = jstDate(cohort.updatedAt, locale)
  if (!date || !finite(stats.win_rate, stats.use_rate, stats.total_matches)) return null
  const brawlerName = locale === "en" ? data.name : data.nameJa

  if (locale === "en") {
    const rank = finite(stats.rank_position) ? ` (#${stats.rank_position})` : ""
    const parts = [`As of ${date.long}, ${brawlerName} sits in Tier ${cohort.tier}${rank} in ${COHORT_LABEL_EN[type]} with a ${pct(stats.win_rate)} win rate and ${pct(stats.use_rate, 2)} use rate (${count(stats.total_matches, "en")} matches over the last ${cohort.windowDays} days).`]
    if (type === "global") {
      const gachi = data.cohorts.gachi
      if (gachi.stats?.sample_sufficient === true && gachi.tier !== "N/A" && finite(gachi.stats.win_rate)) {
        parts.push(` In ${COHORT_LABEL_EN.gachi}, ${brawlerName} ranks Tier ${gachi.tier} (${pct(gachi.stats.win_rate)} WR).`)
      }
    }
    const mode = bestMode(data, type)
    const map = cohort.maps[0]
    const hasMap = Boolean(map && finite(map.win_rate))
    if (mode && hasMap) {
      parts.push(` Best mode: ${translateMode(mode.id, "en")} (${pct(mode.win_rate)} WR); best map: ${translateMap(map.id, "en")} (${pct(map.win_rate)} WR).`)
    } else if (mode) {
      parts.push(` Best mode: ${translateMode(mode.id, "en")} (${pct(mode.win_rate)} WR).`)
    } else if (hasMap) {
      parts.push(` Best map: ${translateMap(map.id, "en")} (${pct(map.win_rate)} WR).`)
    }
    const counters = cohort.unfavorable.slice(0, 2).map(row => row.name)
    if (counters.length) parts.push(` Top counters: ${counters.join(", ")}.`)
    return { date, text: parts.join("") }
  }

  const rank = finite(stats.rank_position) ? `・${stats.rank_position}位` : ""
  const parts = [`${date.long}時点の${COHORT_LABEL[type]}データでは、${data.nameJa}はTier ${cohort.tier}${rank}、勝率${pct(stats.win_rate)}・使用率${pct(stats.use_rate, 2)}です（直近${cohort.windowDays}日・${count(stats.total_matches)}件のプレイヤー戦績）。`]
  if (type === "global") {
    const gachi = data.cohorts.gachi
    if (gachi.stats?.sample_sufficient === true && gachi.tier !== "N/A" && finite(gachi.stats.win_rate)) {
      parts.push(`${COHORT_LABEL.gachi}ではTier ${gachi.tier}（勝率${pct(gachi.stats.win_rate)}）です。`)
    }
  }
  const mode = bestMode(data, type)
  if (mode) parts.push(`得意なモードは${mode.label}（勝率${pct(mode.win_rate)}）`)
  const map = cohort.maps[0]
  const hasMap = Boolean(map && finite(map.win_rate))
  if (hasMap) parts.push(`${mode ? "、" : ""}おすすめマップは${map.label}（勝率${pct(map.win_rate)}）`)
  if (mode || hasMap) parts.push("です。")
  const counters = cohort.unfavorable.slice(0, 2).map(row => row.nameJa)
  if (counters.length) parts.push(`カウンター（苦手な相手）は${counters.join("・")}です。`)
  return { date, text: parts.join("") }
}

export function bestMode(data: BrawlerPageData, type: Cohort) {
  return data.cohorts[type].modes.filter(row => row.sample_sufficient && row.confidence_interval && finite(row.win_rate))
    .sort((a, b) => b.confidence_interval![0] - a.confidence_interval![0] || b.total_matches - a.total_matches)[0] || null
}

export function conditionCohort(data: ConditionPageData): Cohort {
  const hasSufficient = (type: Cohort) => data.cohorts[type].rows.some(row => row.sample_sufficient && finite(row.win_rate))
  if (hasSufficient("global")) return "global"
  if (hasSufficient("gachi")) return "gachi"
  return data.cohorts.global.rows.length ? "global" : "gachi"
}

export function conditionEntryLabel(entry: ConditionPageData["entry"], locale: Locale = "ja"): string {
  if (locale === "ja") return entry.label
  const primaryId = entry.ids.global || entry.ids.gachi || entry.slug
  return entry.kind === "modes" ? translateMode(primaryId, "en") : translateMap(primaryId, "en")
}

export function conditionSummary(data: ConditionPageData, locale: Locale = "ja"): ContentSummary | null {
  const type = conditionCohort(data)
  const cohort = data.cohorts[type]
  const date = jstDate(cohort.updatedAt, locale)
  const top = cohort.rows.filter(row => row.sample_sufficient && finite(row.win_rate)).slice(0, 3)
  const total = cohort.rows.reduce((sum, row) => sum + (finite(row.total_matches) ? row.total_matches : 0), 0)
  if (!date || !top.length || total <= 0) return null

  if (locale === "en") {
    const label = conditionEntryLabel(data.entry, "en")
    const ranked = top.map((row, i) => `#${i + 1} ${row.name} (${pct(row.win_rate)} WR)`).join(", ")
    let gachiNote = ""
    if (type === "global") {
      const gachiTop = data.cohorts.gachi.rows.filter(row => row.sample_sufficient && finite(row.win_rate)).slice(0, 2)
      if (gachiTop.length) {
        gachiNote = ` In ${COHORT_LABEL_EN.gachi}, ${gachiTop.map((row, i) => `#${i + 1} ${row.name} (${pct(row.win_rate)} WR)`).join(" and ")} lead the meta.`
      }
    }
    return {
      date,
      text: `As of ${date.long}, top Brawlers on ${label} in ${COHORT_LABEL_EN[type]} (${count(total, "en")} match records over the last ${cohort.windowDays} days) are ${ranked}.${gachiNote}`,
    }
  }

  const ranked = top.map((row, i) => `${i + 1}位は${row.nameJa}（勝率${pct(row.win_rate)}）`).join("、")
  let gachiNote = ""
  if (type === "global") {
    const gachiTop = data.cohorts.gachi.rows.filter(row => row.sample_sufficient && finite(row.win_rate)).slice(0, 2)
    if (gachiTop.length) {
      gachiNote = `${COHORT_LABEL.gachi}では${gachiTop.map((row, i) => `${i + 1}位${row.nameJa}（勝率${pct(row.win_rate)}）`).join("・")}が上位です。`
    }
  }
  return { date, text: `${date.long}時点の${data.entry.label}・${COHORT_LABEL[type]}データ（直近${cohort.windowDays}日・${count(total)}件のプレイヤー戦績）では、Tierスコア${ranked}です。${gachiNote}` }
}

// Trim at a sentence end so descriptions never stop mid-number.
export function clampDescription(text: string, max = 140) {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const endJa = cut.lastIndexOf("。")
  const endEn = cut.lastIndexOf(". ")
  const end = Math.max(endJa, endEn)
  return end > 40 ? cut.slice(0, end + 1) : cut.slice(0, max - 1) + "…"
}
