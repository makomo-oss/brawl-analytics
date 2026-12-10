import type { Locale } from "./i18n"

// Content revision of /terms (also its sitemap lastmod). Update when the
// terms of service text changes.
export const TERMS_REVISED = "2026-12-08T00:00:00Z"

export const termsCopy = {
  title: "利用規約・免責事項｜利用条件・禁止事項・データ引用ルール",
  description: "ブロスタ分析ツール「ブロラボ（Brawl Lab）」の利用規約および免責事項。非公式ファンツールとしての位置づけ、禁止事項、知的財産権、データ引用ルール、サービス変更および準拠法について定めます。",
}

export const termsCopyEn = {
  title: "Terms of Service & Disclaimer | Usage Rules & Data Attribution",
  description: "BRAWL LAB Terms of Service and Disclaimer covering unofficial fan tool status, prohibited conduct, intellectual property, data citation rules, service changes, and governing law.",
}

export function getTermsCopy(locale: Locale = "ja") {
  return locale === "en" ? termsCopyEn : termsCopy
}
