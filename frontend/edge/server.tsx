import { renderToString } from "react-dom/server.browser"
import { App, type RuntimePage } from "./app"
import { SITE_URL, getSearchCopy, siteBrandName } from "@/lib/seo"
import shell from "./generated-shell.json"
import { collectionSchema, conditionSchema, conditionBreadcrumbs, conditionLabel, normalizeDate } from "@/lib/condition-pages"
import { pageSchema, dataPath, indexablePage } from "@/lib/llm-data"
import { siteNodes, SITE_ID, PUBLISHER_ID, GAME_ID, reference } from "@/lib/site-schema"
import { brawlerCopy, conditionHubCopy, conditionPageCopy, getCompanionCopy, getPlayerCopy, tierCopy } from "@/lib/page-copy"
import { tierSummary } from "@/lib/page-insights"
import { getAboutCopy, ABOUT_REVISED } from "@/lib/about"
import { getPrivacyCopy, PRIVACY_REVISED } from "@/lib/privacy"
import { getContactCopy } from "@/lib/contact"
import { getTermsCopy, TERMS_REVISED } from "@/lib/terms"
import { GUIDES_REVISED, getGuideBySlug, getGuides, getGuidesIndexCopy } from "@/lib/guides"
import { brawlerFaq, brawlersDirectoryFaq, conditionFaq, faqNode, getCompanionFaq, getPlayerFaq, tierFaq } from "@/lib/faq"
import { getSiteSections } from "@/lib/site-sections"
import { applyBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { localeFromPath, localizePath, stripLocalePrefix, type Locale } from "@/lib/i18n"

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, value => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[value]!)
const safeJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c")

function pageCopy(page: RuntimePage, locale: Locale) {
  const copy = getSearchCopy(locale)
  switch (page.kind) {
    case "home": return copy.home
    case "tier": return tierCopy(page.tierData, Date.now(), page.gachiTierData, locale)
    case "player": return getPlayerCopy(locale)
    case "companion": return getCompanionCopy(locale)
    case "about": return getAboutCopy(locale)
    case "privacy": return getPrivacyCopy(locale)
    case "contact": return getContactCopy(locale)
    case "terms": return getTermsCopy(locale)
    case "guides": return getGuidesIndexCopy(locale)
    case "guide": {
      const guide = getGuideBySlug(page.slug, locale)
      return guide ? { title: guide.title, description: guide.description } : getGuidesIndexCopy(locale)
    }
    case "detail": return brawlerCopy(page.data, locale)
    case "condition": return conditionPageCopy(page.data, Date.now(), locale)
    case "conditions": return conditionHubCopy(page.category, page.index, locale)
    default: return copy.brawlers
  }
}

function generalNodes(page: RuntimePage, url: string, name: string, description: string, locale: Locale) {
  const isEn = locale === "en"
  const nodes: (Record<string, unknown> | null)[] = []
  const webPage: Record<string, unknown> = {
    "@type": "WebPage", "@id": url, url, name, inLanguage: locale,
    isPartOf: reference(SITE_ID), about: reference(GAME_ID),
    dateModified: (page.kind === "home" || page.kind === "tier") ? normalizeDate(page.tierData.updated_at) || undefined : undefined,
  }
  nodes.push(webPage)
  if (page.kind === "tier") {
    const summary = tierSummary(page.tierData, "global", undefined, undefined, locale)
    const gachiSummary = tierSummary(page.gachiTierData, "gachi", undefined, undefined, locale)
    webPage.keywords = isEn
      ? ["Brawl Stars tier list", "best Brawlers", "Brawl Stars meta", "Brawl Stars Ranked tier list", "Brawl Stars win rates"]
      : ["ブロスタ 最強", "ブロスタ 最強キャラ", "ブロスタ 最強キャラランキング", "ブロスタ ティア表", "ブロスタ ガチバトル 最強"]
    if (summary) {
      webPage.mainEntity = reference(`${url}#top10`)
      nodes.push({
        "@type": "ItemList", "@id": `${url}#top10`,
        name: isEn ? "Top 10 Best Brawlers in Brawl Stars" : "ブロスタ最強キャラランキング TOP10",
        itemListOrder: "https://schema.org/ItemListOrderAscending", numberOfItems: summary.top.length,
        itemListElement: summary.top.map(row => ({ "@type": "ListItem", position: row.rank, name: row.name, url: `${SITE_URL}${localizePath(`/brawlers/${row.slug}`, locale)}` })),
      })
    }
    if (gachiSummary) {
      const gachiTop = gachiSummary.top.slice(0, 5)
      nodes.push({
        "@type": "ItemList", "@id": `${url}#gachi-top5`,
        name: isEn ? "Top 5 Ranked (Mythic+) Brawlers" : "ガチバトル（エリート以上）最強キャラ TOP5",
        itemListOrder: "https://schema.org/ItemListOrderAscending", numberOfItems: gachiTop.length,
        itemListElement: gachiTop.map(row => ({ "@type": "ListItem", position: row.rank, name: row.name, url: `${SITE_URL}${localizePath(`/brawlers/${row.slug}`, locale)}` })),
      })
    }
    nodes.push(faqNode(url, tierFaq(summary, page.tierData, gachiSummary, locale), locale))
  }
  if (page.kind === "about") Object.assign(webPage, { "@type": "AboutPage", about: reference(PUBLISHER_ID), dateModified: ABOUT_REVISED })
  if (page.kind === "privacy") Object.assign(webPage, { about: reference(PUBLISHER_ID), dateModified: PRIVACY_REVISED })
  if (page.kind === "contact") Object.assign(webPage, { "@type": "ContactPage", about: reference(PUBLISHER_ID) })
  if (page.kind === "terms") Object.assign(webPage, { about: reference(PUBLISHER_ID), dateModified: TERMS_REVISED })
  if (page.kind === "guides") {
    const guides = getGuides(locale)
    Object.assign(webPage, { "@type": "CollectionPage", dateModified: GUIDES_REVISED, mainEntity: reference(`${url}#guides`) })
    nodes.push({
      "@type": "ItemList",
      "@id": `${url}#guides`,
      name: isEn ? "Brawl Stars Strategy Guides" : "ブロスタ攻略ガイド一覧",
      numberOfItems: guides.length,
      itemListElement: guides.map((guide, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: guide.title,
        url: `${SITE_URL}${localizePath(`/guides/${guide.slug}`, locale)}`,
      })),
    })
  }
  if (page.kind === "guide") {
    const guide = getGuideBySlug(page.slug, locale)
    if (guide) {
      const articleId = `${url}#article`
      const sectionImages = guide.sections
        .map(section => section.image?.src)
        .filter((src): src is string => Boolean(src))
        .map(src => (src.startsWith("http") ? src : `${SITE_URL}${src}`))
      const articleImages = sectionImages.length > 0
        ? Array.from(new Set([...sectionImages, `${SITE_URL}/icon-512.png`]))
        : `${SITE_URL}/icon-512.png`
      Object.assign(webPage, { datePublished: guide.publishedAt, dateModified: guide.updatedAt, mainEntity: reference(articleId) })
      nodes.push({
        "@type": "Article",
        "@id": articleId,
        headline: guide.title,
        description: guide.description,
        inLanguage: locale,
        datePublished: guide.publishedAt,
        dateModified: guide.updatedAt,
        author: reference(PUBLISHER_ID),
        publisher: reference(PUBLISHER_ID),
        isPartOf: reference(SITE_ID),
        about: reference(GAME_ID),
        mainEntityOfPage: reference(url),
        image: articleImages,
      })
      nodes.push({
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: isEn ? "Home" : "ホーム", item: `${SITE_URL}${localizePath("/", locale)}` },
          { "@type": "ListItem", position: 2, name: isEn ? "Guides" : "攻略ガイド", item: `${SITE_URL}${localizePath("/guides", locale)}` },
          { "@type": "ListItem", position: 3, name: guide.shortTitle, item: url },
        ],
      })
    }
  }
  if (page.kind === "player" || page.kind === "companion") {
    const appId = `${url}#tool`
    webPage.mainEntity = reference(appId)
    nodes.push({
      "@type": "WebApplication",
      "@id": appId,
      name: isEn
        ? (page.kind === "player" ? "Brawl Stars Player Stats & Win Rate Tracker" : "Brawl Stars Ranked Draft Companion")
        : (page.kind === "player" ? "ブロスタ戦績検索・勝率確認ツール" : "ブロスタ ガチバトル BAN・ピック提案ツール"),
      url,
      description,
      applicationCategory: "GameApplication",
      operatingSystem: "Web",
      inLanguage: locale,
      offers: { "@type": "Offer", price: "0", priceCurrency: isEn ? "USD" : "JPY" },
      publisher: reference(PUBLISHER_ID),
      isPartOf: reference(SITE_ID),
      about: reference(GAME_ID),
    })
    nodes.push(faqNode(url, page.kind === "player" ? getPlayerFaq(locale) : getCompanionFaq(locale), locale))
  }
  return nodes.filter(Boolean) as Record<string, unknown>[]
}

export function renderPage(page: RuntimePage) {
  const locale: Locale = page.locale || localeFromPath(page.path)
  const isEn = locale === "en"
  const normalizedPage: RuntimePage = { ...page, locale }
  if ("catalog" in normalizedPage && Array.isArray(normalizedPage.catalog)) {
    applyBrawlerCatalog({ brawlers: normalizedPage.catalog }, { notify: false })
  }
  const overview = normalizedPage.kind === "home" || normalizedPage.kind === "tier"
  const general = overview || normalizedPage.kind === "player" || normalizedPage.kind === "companion" || normalizedPage.kind === "about" || normalizedPage.kind === "privacy" || normalizedPage.kind === "contact" || normalizedPage.kind === "terms" || normalizedPage.kind === "guides" || normalizedPage.kind === "guide"
  const isDetail = normalizedPage.kind === "detail"
  const name = isDetail ? (isEn ? normalizedPage.data.name : normalizedPage.data.nameJa) : ""
  const copy = pageCopy(normalizedPage, locale)
  const brand = siteBrandName(locale)
  const title = `${copy.title} | ${brand}`
  const description = copy.description
  const index = general || indexablePage(normalizedPage as import("@/lib/llm-data").PublicPage)
  const basePath = stripLocalePrefix(normalizedPage.path)
  const jaUrl = `${SITE_URL}${localizePath(basePath, "ja")}`
  const enUrl = `${SITE_URL}${localizePath(basePath, "en")}`
  const url = isEn ? enUrl : jaUrl
  const hreflangLinks = index
    ? `<link rel="alternate" hreflang="ja" href="${escapeHtml(jaUrl)}"><link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}"><link rel="alternate" hreflang="x-default" href="${escapeHtml(enUrl)}">`
    : ""
  const breadcrumb = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: isEn ? "Home" : "ホーム", item: `${SITE_URL}${localizePath("/", locale)}` },
    { "@type": "ListItem", position: 2, name: isEn ? "Brawlers" : "キャラ一覧", item: `${SITE_URL}${localizePath("/brawlers", locale)}` },
    ...(isDetail ? [{ "@type": "ListItem", position: 3, name, item: url }] : []),
  ] }
  const schema = normalizedPage.kind === "condition"
    ? conditionSchema(normalizedPage.data, locale)
    : normalizedPage.kind === "conditions"
      ? collectionSchema(
          normalizedPage.path,
          copy.title,
          conditionBreadcrumbs(undefined, normalizedPage.category, locale),
          normalizedPage.index[normalizedPage.category].map(row => ({ name: conditionLabel(row, locale), path: localizePath(row.path, locale) })),
          locale,
        )
      : normalizedPage.kind === "directory"
        ? collectionSchema(
            normalizedPage.path,
            copy.title,
            [{ name: isEn ? "Home" : "ホーム", path: localizePath("/", locale) }, { name: isEn ? "Brawlers" : "キャラ一覧", path: localizePath("/brawlers", locale) }],
            normalizedPage.entries.map(row => ({ name: isEn ? row.name : row.nameJa, path: localizePath(`/brawlers/${row.slug}`, locale) })),
            locale,
          )
        : breadcrumb
  let structured: { "@context": string; "@graph": unknown[] } = general
    ? { "@context": "https://schema.org", "@graph": [...siteNodes(locale), ...generalNodes(normalizedPage, url, copy.title, description, locale)] }
    : pageSchema(normalizedPage as import("@/lib/llm-data").PublicPage, schema, true, locale)
  if (normalizedPage.kind === "detail") { const faq = faqNode(url, brawlerFaq(normalizedPage.data, locale), locale); if (faq) structured = { ...structured, "@graph": [...structured["@graph"], faq] } }
  if (normalizedPage.kind === "directory") { const faq = faqNode(url, brawlersDirectoryFaq(normalizedPage.entries.length, locale), locale); if (faq) structured = { ...structured, "@graph": [...structured["@graph"], faq] } }
  if (normalizedPage.kind === "condition") { const faq = faqNode(url, conditionFaq(normalizedPage.data, locale), locale); if (faq) structured = { ...structured, "@graph": [...structured["@graph"], faq] } }
  const dataLinks = general ? "" : `<link rel="alternate" type="application/json" href="${SITE_URL}${dataPath(normalizedPage.path)}"><link rel="describedby" type="application/json" href="${SITE_URL}/data/index.json"><link rel="describedby" type="application/ld+json" href="${SITE_URL}/data/catalog.jsonld">`
  const llmsLink = `<link rel="alternate" type="text/plain" title="LLMs.txt" href="${SITE_URL}/llms.txt">`
  const robots = index ? "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1" : "noindex, follow"
  const image = `<meta property="og:image" content="${SITE_URL}/icon-512.png"><meta property="og:image:width" content="512"><meta property="og:image:height" content="512"><meta property="og:image:alt" content="${escapeHtml(brand)}">`
  const NON_AD_KINDS = new Set<RuntimePage["kind"]>(["player", "companion", "contact", "privacy", "terms"])
  const allowAds = index && !NON_AD_KINDS.has(normalizedPage.kind)
  const adsenseMeta = `<meta name="google-adsense-account" content="ca-pub-3162408161627830">`
  const adsenseScript = allowAds
    ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3162408161627830" crossorigin="anonymous"></script>`
    : ""
  const adsenseHead = `${adsenseMeta}${adsenseScript}`
  const ogType = normalizedPage.kind === "guide" ? "article" : "website"
  const ogLocale = isEn ? "en_US" : "ja_JP"
  const ogLocaleAlt = isEn ? "ja_JP" : "en_US"
  return `<!DOCTYPE html><html lang="${locale}" class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="color-scheme" content="dark"><meta name="theme-color" content="#090e1d">${adsenseHead}${shell.links}<link rel="manifest" href="/manifest.json"><link rel="preconnect" href="https://cdn.brawlify.com" crossorigin><title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${escapeHtml(url)}">${hreflangLinks}${llmsLink}${dataLinks}<meta name="robots" content="${robots}"><meta property="og:type" content="${ogType}"><meta property="og:locale" content="${ogLocale}"><meta property="og:locale:alternate" content="${ogLocaleAlt}"><meta property="og:site_name" content="${escapeHtml(brand)}"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(url)}">${image}<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${escapeHtml(title)}"><meta name="twitter:description" content="${escapeHtml(description)}"><meta name="twitter:image" content="${SITE_URL}/icon-512.png"><meta name="twitter:image:alt" content="${escapeHtml(brand)}"><script type="application/ld+json">${safeJson(structured)}</script></head><body class="${shell.bodyClass}"><div id="brawler-runtime">${renderToString(<App page={normalizedPage} />)}</div><script id="brawler-page-data" type="application/json">${safeJson(normalizedPage)}</script><script type="module" src="${shell.client}"></script></body></html>`
}

export function renderNotFound(locale: Locale = "ja") {
  const isEn = locale === "en"
  const brand = siteBrandName(locale)
  const title = isEn ? `Page Not Found | ${brand}` : `ページが見つかりません | ${brand}`
  const description = isEn
    ? "The page you are looking for may have moved or been removed. Browse BRAWL LAB's main tools below."
    : "お探しのページは移動または削除された可能性があります。ブロラボの主要ツールから目的のページをご覧ください。"
  const homeItem = isEn
    ? { path: "/en", label: "Home", description: "Player stats lookup and today's Ranked meta snapshot" }
    : { path: "/", label: "ホーム", description: "プレイヤー戦績検索と今日のガチバトル環境速報" }
  const links = [
    homeItem,
    ...getSiteSections(locale).map(section => ({ ...section, path: localizePath(section.path, locale) })),
  ]
    .map(section => `<a href="${escapeHtml(section.path)}" class="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 hover:border-primary/40 transition-colors block"><span class="block font-bold text-sm text-zinc-100">${escapeHtml(section.label)}</span><span class="block text-xs text-muted-foreground mt-1">${escapeHtml(section.description)}</span></a>`)
    .join("")
  return `<!DOCTYPE html><html lang="${locale}" class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="color-scheme" content="dark"><meta name="theme-color" content="#090e1d">${shell.links}<link rel="manifest" href="/manifest.json"><title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><meta name="robots" content="noindex, follow"></head><body class="${shell.bodyClass}"><main id="main-content" class="container mx-auto px-4 py-16 max-w-2xl space-y-6 text-center"><p class="text-xs font-bold tracking-widest text-muted-foreground">404 NOT FOUND</p><h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight">${isEn ? "Page Not Found" : "ページが見つかりません"}</h1><p class="text-sm leading-relaxed text-muted-foreground">${isEn ? "This URL may have changed or fallen outside the active stats window. Pick one of our main tools below." : "URLが変更されたか、集計期間外のため掲載が終了したページです。以下の主要ページから目的の情報をお探しください。"}</p><nav aria-label="${isEn ? "Main pages" : "主要ページ"}" class="grid sm:grid-cols-2 gap-3 text-left pt-2">${links}</nav></main></body></html>`
}

export const runtimeVersion = shell.version
