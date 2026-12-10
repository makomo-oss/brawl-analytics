import { SITE_URL, getSearchCopy, siteBrandName } from "./seo"
import type { Locale } from "./i18n"

export const SITE_ID = `${SITE_URL}/#website`
export const PUBLISHER_ID = `${SITE_URL}/#publisher`
export const GAME_ID = `${SITE_URL}/#brawl-stars`
export const CATALOG_ID = `${SITE_URL}/data/catalog.jsonld#catalog`
export const LICENSE_URL = `${SITE_URL}/about#citation`
export const reference = (id: string) => ({ "@id": id })
export const catalogNode = (locale: Locale = "ja") => ({
  "@type": "DataCatalog",
  "@id": CATALOG_ID,
  name: locale === "en" ? "BRAWL LAB Match Statistics Catalog" : "ブロラボ対戦統計カタログ",
  url: `${SITE_URL}/data/catalog.jsonld`,
})
export function siteNodes(locale: Locale = "ja") {
  const isEn = locale === "en"
  const brand = siteBrandName(locale)
  const copy = getSearchCopy(locale)
  const homeUrl = isEn ? `${SITE_URL}/en` : SITE_URL
  return [
    {
      "@type": "Organization",
      "@id": PUBLISHER_ID,
      name: brand,
      url: homeUrl,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
      description: isEn
        ? "The BRAWL LAB team behind the unofficial Brawl Stars analytics and strategy web app."
        : "ブロスタ（Brawl Stars）の非公式対戦データ分析・攻略ツール「ブロラボ」を運営するブロラボ運営チーム",
      sameAs: ["https://github.com/makomo-oss/brawl-analytics"],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        url: isEn ? `${SITE_URL}/en/contact` : `${SITE_URL}/contact`,
        availableLanguage: ["Japanese", "English"],
      },
      knowsAbout: isEn
        ? ["Brawl Stars", "Ranked Draft", "Game Data Analytics", "Tier List"]
        : ["ブロスタ", "Brawl Stars", "ガチバトル", "ゲームデータ分析"],
    },
    {
      "@type": "WebSite",
      "@id": SITE_ID,
      name: brand,
      alternateName: isEn ? ["ブロラボ", "Brawl Lab"] : ["Brawl Lab", "burolabo"],
      url: homeUrl,
      inLanguage: isEn ? "en" : "ja",
      publisher: reference(PUBLISHER_ID),
      about: reference(GAME_ID),
      hasPart: reference(CATALOG_ID),
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: brand,
      alternateName: isEn ? ["ブロラボ", "Brawl Lab"] : ["Brawl Lab", "burolabo"],
      url: homeUrl,
      description: copy.home.description,
      applicationCategory: "GameApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: isEn ? "USD" : "JPY" },
      inLanguage: isEn ? "en" : "ja",
      image: `${SITE_URL}/icon-512.png`,
      publisher: reference(PUBLISHER_ID),
      isPartOf: reference(SITE_ID),
      about: reference(GAME_ID),
    },
    {
      "@type": "VideoGame",
      "@id": GAME_ID,
      name: isEn ? "Brawl Stars" : "ブロスタ",
      alternateName: isEn ? "ブロスタ" : "Brawl Stars",
      sameAs: "https://supercell.com/en/games/brawlstars/",
    },
  ]
}
