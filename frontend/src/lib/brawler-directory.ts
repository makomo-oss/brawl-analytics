import type { brawlerEntries, Cohort } from "./brawler-page-data"
import type { Locale } from "./i18n"

export const directorySorts = {
  japanese: "名前（あいうえお順）",
  rarity: "レア度が高い順",
  win_rate: "勝率が高い順",
  use_rate: "使用率が高い順",
} as const

export const directorySortsEn = {
  japanese: "Name (A–Z)",
  rarity: "Highest Rarity",
  win_rate: "Highest Win Rate",
  use_rate: "Highest Use Rate",
} as const

export function getDirectorySorts(locale: Locale = "ja") {
  return locale === "en" ? directorySortsEn : directorySorts
}

/** Short labels for buttons with little room (phone picker, PC segment). */
export const directorySortsShort = {
  japanese: "名前順",
  rarity: "レア度順",
  win_rate: "勝率順",
  use_rate: "使用率順",
} as const

export const directorySortsShortEn = {
  japanese: "Name",
  rarity: "Rarity",
  win_rate: "Win Rate",
  use_rate: "Use Rate",
} as const

export function getDirectorySortsShort(locale: Locale = "ja") {
  return locale === "en" ? directorySortsShortEn : directorySortsShort
}

export type DirectorySort = keyof typeof directorySorts
export type DirectoryEntry = ReturnType<typeof brawlerEntries>[number]

export const rarityNames: Record<number, string> = {
  1: "初期キャラ", 2: "レア", 3: "スーパーレア", 4: "ハイパーレア",
  5: "ウルトラレア", 6: "レジェンドレア", 7: "ウルトラレジェンドレア",
}

export const rarityNamesEn: Record<number, string> = {
  1: "Starting Brawler", 2: "Rare", 3: "Super Rare", 4: "Epic",
  5: "Mythic", 6: "Legendary", 7: "Ultra Legendary",
}

export function rarityLabelById(id: number | null | undefined, fallback?: string, locale: Locale = "ja") {
  const dict = locale === "en" ? rarityNamesEn : rarityNames
  const defaultFallback = fallback ?? (locale === "en" ? "Unknown Rarity" : "レア度不明")
  return id != null && Object.hasOwn(dict, id) ? dict[id] : defaultFallback
}

export function brawlerRarityLabel(entry: DirectoryEntry, locale: Locale = "ja") {
  return entry.rarity ? rarityLabelById(entry.rarity.id, entry.rarity.name, locale) : (locale === "en" ? "Unknown Rarity" : "レア度不明")
}

export function normalizeBrawlerSearch(value: string) {
  return value.normalize("NFKC").toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, char => String.fromCharCode(char.charCodeAt(0) - 0x60))
    .replace(/[\s_.&・-]/g, "")
}

export function filterAndSortBrawlers(
  entries: readonly DirectoryEntry[],
  query: string,
  sort: DirectorySort,
  cohort: Cohort,
  locale: Locale = "ja",
) {
  const search = normalizeBrawlerSearch(query)
  const filtered = entries.filter(entry => [entry.nameJa, entry.name, entry.slug].some(name => normalizeBrawlerSearch(name).includes(search)))
  const nameOrder = (a: DirectoryEntry, b: DirectoryEntry) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0
  const alphaOrder = (a: DirectoryEntry, b: DirectoryEntry) =>
    locale === "en"
      ? a.name.localeCompare(b.name, "en") || nameOrder(a, b)
      : a.nameJa.localeCompare(b.nameJa, "ja") || nameOrder(a, b)
  const rarityRank = (entry: DirectoryEntry) => entry.rarity && Object.hasOwn(rarityNames, entry.rarity.id) ? entry.rarity.id : 0
  return filtered.sort((a, b) => {
    if (sort === "japanese") return alphaOrder(a, b)
    if (sort === "rarity") return rarityRank(b) - rarityRank(a) || alphaOrder(a, b)
    const left = a.directoryStats[cohort], right = b.directoryStats[cohort]
    if (!left || !right) return Number(!!right) - Number(!!left) || nameOrder(a, b)
    // Small, lucky samples must not lead the win-rate ranking.
    if (sort === "win_rate" && left.sample_sufficient !== right.sample_sufficient) return Number(right.sample_sufficient) - Number(left.sample_sufficient)
    return right[sort] - left[sort] || nameOrder(a, b)
  })
}
