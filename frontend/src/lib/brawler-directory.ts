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
export type SortDirection = "asc" | "desc"

/** Each sort's natural order: names A→Z, numbers high to low. */
export const defaultSortDirection: Record<DirectorySort, SortDirection> = {
  japanese: "asc",
  rarity: "desc",
  win_rate: "desc",
  use_rate: "desc",
}

/** What a sort is about, without the direction (sort sheet, PC title). */
export const directorySortSubjects = { japanese: "名前", rarity: "レア度", win_rate: "勝率", use_rate: "使用率" } as const
export const directorySortSubjectsEn = { japanese: "Name", rarity: "Rarity", win_rate: "Win rate", use_rate: "Use rate" } as const

export function getDirectorySortSubjects(locale: Locale = "ja") {
  return locale === "en" ? directorySortSubjectsEn : directorySortSubjects
}

/** Label for one direction of a sort, e.g. 高い順 / 低い順, あ→ん / ん→あ. */
export function sortDirectionLabel(sort: DirectorySort, direction: SortDirection, locale: Locale = "ja") {
  if (sort === "japanese") {
    if (locale === "en") return direction === "asc" ? "A→Z" : "Z→A"
    return direction === "asc" ? "あ→ん" : "ん→あ"
  }
  if (locale === "en") return direction === "desc" ? "High→Low" : "Low→High"
  return direction === "desc" ? "高い順" : "低い順"
}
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
  direction: SortDirection = defaultSortDirection[sort],
) {
  // +1 keeps the sort's natural order, -1 flips only the main key; ties and the
  // "no data" / "low sample" groups stay where they are in both directions.
  const flip = direction === defaultSortDirection[sort] ? 1 : -1
  const search = normalizeBrawlerSearch(query)
  const filtered = entries.filter(entry => [entry.nameJa, entry.name, entry.slug].some(name => normalizeBrawlerSearch(name).includes(search)))
  const nameOrder = (a: DirectoryEntry, b: DirectoryEntry) => a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0
  const alphaOrder = (a: DirectoryEntry, b: DirectoryEntry) =>
    locale === "en"
      ? a.name.localeCompare(b.name, "en") || nameOrder(a, b)
      : a.nameJa.localeCompare(b.nameJa, "ja") || nameOrder(a, b)
  const rarityRank = (entry: DirectoryEntry) => entry.rarity && Object.hasOwn(rarityNames, entry.rarity.id) ? entry.rarity.id : 0
  return filtered.sort((a, b) => {
    if (sort === "japanese") return flip * alphaOrder(a, b)
    if (sort === "rarity") {
      const left = rarityRank(a), right = rarityRank(b)
      // Unknown rarity stays last whichever way the list runs.
      if (!left || !right) return Number(!!right) - Number(!!left) || alphaOrder(a, b)
      return flip * (right - left) || alphaOrder(a, b)
    }
    const left = a.directoryStats[cohort], right = b.directoryStats[cohort]
    if (!left || !right) return Number(!!right) - Number(!!left) || nameOrder(a, b)
    // Small, lucky samples must not lead the win-rate ranking.
    if (sort === "win_rate" && left.sample_sufficient !== right.sample_sufficient) return Number(right.sample_sufficient) - Number(left.sample_sufficient)
    return flip * (right[sort] - left[sort]) || nameOrder(a, b)
  })
}
