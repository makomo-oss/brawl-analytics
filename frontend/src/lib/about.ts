import type { Locale } from "./i18n"

// Content revision of /about (also its sitemap lastmod). Update when the
// methodology text changes.
export const ABOUT_REVISED = "2026-12-08T00:00:00Z"

export const aboutCopy = {
  title: "ブロラボについて・集計方法｜データの出典と更新頻度",
  description: "ブロスタの非公式分析ツール「ブロラボ」の運営情報と集計方法。公式APIの対戦記録をもとにした直近60日の集計、Tierの決め方、全体とガチバトルの違い、更新頻度、データの扱いを説明します。",
}

export const aboutCopyEn = {
  title: "About BRAWL LAB & Methodology | Data Sources & Update Cadence",
  description: "Learn how BRAWL LAB aggregates official Brawl Stars API match logs over a rolling 60-day window, calculates tier scores, separates All Matches from Ranked, and handles updates and disclaimers.",
}

export function getAboutCopy(locale: Locale = "ja") {
  return locale === "en" ? aboutCopyEn : aboutCopy
}
