import { fetchPublicStats, getCachedPublicStats } from "./public-stats-cache"
import { buildTierLookup, normalizeBrawlerId, type DraftCharStats, type DraftMetaData } from "./companion-logic"
import type { Locale } from "./i18n"

export function draftDataUrls(api: string, mode: string, map: string) {
  const mapUrl = `${api}/meta/tier-list?type=gachi&sub_type=map&id=${encodeURIComponent(map)}&mode=${encodeURIComponent(mode)}`
  return {
    base: mapUrl,
    details: `${mapUrl}&include_details=true&include_matchup_fallback=false`,
    mode: `${api}/meta/tier-list?type=gachi&sub_type=mode&id=${encodeURIComponent(mode)}`
  }
}

type DraftUrls = ReturnType<typeof draftDataUrls>

function withModeScores(data: DraftMetaData, modeData: DraftMetaData | null | undefined): DraftMetaData {
  // Both cache reads and fetches return isolated copies.
  const mapTierByNorm = buildTierLookup(data?.tiers)
  const modeTierByNorm = buildTierLookup(modeData?.tiers)
  const modeChars = modeData?.characters && typeof modeData.characters === "object" ? modeData.characters : {}
  const modeByNorm = new Map<string, DraftCharStats | null | undefined>()
  for (const [key, entry] of Object.entries(modeChars)) {
    const norm = normalizeBrawlerId(key)
    if (norm && !modeByNorm.has(norm)) modeByNorm.set(norm, entry)
  }

  for (const [name, stats] of Object.entries(data?.characters ?? {})) {
    if (!stats || typeof stats !== "object") continue
    const normName = normalizeBrawlerId(name)
    stats.map_tier = mapTierByNorm.get(normName) ?? null
    const modeEntry = Object.hasOwn(modeChars, name) ? modeChars[name] : modeByNorm.get(normName)
    if (
      modeEntry &&
      typeof modeEntry === "object" &&
      modeEntry.sample_sufficient !== false &&
      typeof modeEntry.score === "number" &&
      Number.isFinite(modeEntry.score)
    ) {
      stats.mode_score = modeEntry.score
      stats.mode_tier = modeTierByNorm.get(normName) ?? null
    } else {
      stats.mode_score = undefined
      stats.mode_tier = null
    }
  }
  return data
}

export function cachedDraftDetails(urls: DraftUrls) {
  const data = getCachedPublicStats(urls.details)
  const mode = getCachedPublicStats(urls.mode)
  return data && Object.keys(data.characters ?? {}).length && mode ? withModeScores(data, mode) : undefined
}

export function fetchDraftBase(urls: DraftUrls) {
  // BAN ranking only uses map scores. Do not wait for the pair matrix here.
  return fetchPublicStats(urls.base)
}

export async function fetchDraftDetails(urls: DraftUrls, locale: Locale = "ja") {
  const [data, mode] = await Promise.all([
    fetchPublicStats(urls.details), fetchPublicStats(urls.mode)
  ])
  if (!Object.keys(data.characters ?? {}).length) {
    throw new Error(
      locale === "en"
        ? "Not enough Ranked match data for this map yet. Please select another map."
        : "このマップのガチバトルデータが不足しています。別のマップを選択してください。"
    )
  }
  return withModeScores(data, mode)
}

export function prefetchDraftData(urls: DraftUrls) {
  // Reuse in-flight requests when Start is clicked; failures remain retryable.
  void fetchDraftBase(urls).catch(() => {})
  void fetchDraftDetails(urls).catch(() => {})
}
