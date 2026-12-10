import type { Locale } from "./i18n"

// Content revision of /privacy (also its sitemap lastmod). Update when the
// privacy policy text changes.
export const PRIVACY_REVISED = "2026-12-08T00:00:00Z"

export const privacyCopy = {
  title: "プライバシーポリシー｜広告配信・Cookie・データの取り扱い",
  description: "ブロスタ分析ツール「ブロラボ（Brawl Lab）」のプライバシーポリシー。Google AdSenseによる広告配信とCookieの利用、パーソナライズ広告の無効化方法、プレイヤーデータ・お問い合わせ情報の取り扱い、免責事項を説明します。",
}

export const privacyCopyEn = {
  title: "Privacy Policy | Ads, Cookies & Data Handling",
  description: "BRAWL LAB Privacy Policy covering Google AdSense advertising and cookies, opting out of personalized ads, Brawl Stars player data handling, contact form submissions, and disclaimers.",
}

export function getPrivacyCopy(locale: Locale = "ja") {
  return locale === "en" ? privacyCopyEn : privacyCopy
}
