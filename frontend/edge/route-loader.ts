import type { RuntimePage } from "./app"
import { isTierListData } from "@/lib/tier-data"
import { isDraftCategories } from "@/lib/draft-categories"
import { isGuideSlug } from "@/lib/guides"
import { localeFromPath, stripLocalePrefix } from "@/lib/i18n"

export const NON_AD_PATHS = new Set(["/player", "/companion", "/contact", "/privacy", "/terms"])

export function isAdFreePath(path: string): boolean {
  const clean = stripLocalePrefix(path === "/" ? "/" : path.replace(/\/$/, ""))
  return NON_AD_PATHS.has(clean)
}

export function shouldUseFullDocumentNavigation(currentHasAds: boolean, targetPath: string, targetHtml?: string): boolean {
  if (!currentHasAds) return false
  if (isAdFreePath(targetPath)) return true
  if (typeof targetHtml === "string" && !targetHtml.includes("adsbygoogle.js")) return true
  return false
}

export function isRuntimePath(path: string) {
  const base = stripLocalePrefix(path)
  if (base === "/" || /^\/(?:player|companion|tier|guides|about|privacy|contact|terms)$/.test(base)) return true
  if (base.startsWith("/guides/")) {
    const slug = base.slice("/guides/".length)
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && isGuideSlug(slug)
  }
  return /^\/(?:brawlers|modes|maps)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(base)
}

export function isRuntimePage(value: unknown, path: string): value is RuntimePage {
  if (!value || typeof value !== "object" || !("path" in value) || value.path !== path || !("kind" in value)) return false
  const page = value as RuntimePage
  const base = stripLocalePrefix(path)
  switch (page.kind) {
    case "player": return base === "/player"
    case "about": return base === "/about"
    case "privacy": return base === "/privacy"
    case "contact": return base === "/contact"
    case "terms": return base === "/terms"
    case "guides": return base === "/guides"
    case "guide": return typeof page.slug === "string" && isGuideSlug(page.slug) && base === `/guides/${page.slug}`
    case "companion": return base === "/companion" && isDraftCategories(page.categories)
    case "home": case "tier": return base === (page.kind === "home" ? "/" : "/tier") && isTierListData(page.tierData) && !!page.initialMatchups
    case "directory": return base === "/brawlers" && Array.isArray(page.entries)
    case "detail": return base.startsWith("/brawlers/") && !!page.data?.cohorts?.global && !!page.data.cohorts.gachi
    case "conditions": return (page.category === "modes" || page.category === "maps") && base === `/${page.category}` && Array.isArray(page.index?.modes) && Array.isArray(page.index?.maps)
    case "condition": return /^\/(modes|maps)\//.test(base) && !!page.data?.cohorts?.global && !!page.data.cohorts.gachi
    default: return false
  }
}

export type RouteDocument = { page: RuntimePage; html: string }

function createTimeout(ms: number) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return { signal: AbortSignal.timeout(ms), cleanup: () => {} }
  }
  if (typeof AbortController === "function") {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(new Error("Timed out")), ms)
    return { signal: controller.signal, cleanup: () => clearTimeout(timer) }
  }
  return { signal: undefined, cleanup: () => {} }
}

// Documents remain the source of truth for data, SEO and outage fallbacks.
// A bounded, short-lived memory cache makes revisits immediate without masking
// future statistics updates or accumulating every character visited.
export function createRouteLoader(fetcher: typeof fetch = fetch) {
  const cache = new Map<string, { value: RouteDocument; at: number }>()
  const pending = new Map<string, Promise<RouteDocument>>()
  return {
    async load(path: string): Promise<RouteDocument> {
      const isEn = localeFromPath(path) === "en"
      if (!isRuntimePath(path)) throw new Error(isEn ? "Cannot navigate to this page." : "この画面には移動できません。")
      const cached = cache.get(path)
      if (cached && Date.now() - cached.at < 60_000) return cached.value
      const running = pending.get(path)
      if (running) return running
      const job = (async () => {
        const timeout = createTimeout(15_000)
        let response: Response
        try {
          response = await fetcher(path, {
            headers: { Accept: "text/html" },
            ...(timeout.signal ? { signal: timeout.signal } : {}),
          })
        } finally {
          timeout.cleanup()
        }
        if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) throw new Error(isEn ? "Failed to load the page." : "画面を読み込めませんでした。")
        const html = await response.text()
        if (html.length > 4_000_000) throw new Error(isEn ? "Failed to load page data." : "画面のデータを取得できませんでした。")
        const raw = html.match(/<script id="brawler-page-data" type="application\/json">([^<]+)<\/script>/)?.[1]
        const page: unknown = raw ? JSON.parse(raw) : null
        if (!isRuntimePage(page, path)) throw new Error(isEn ? "Failed to load page data." : "画面のデータを取得できませんでした。")
        const value = { page, html }
        cache.delete(path)
        cache.set(path, { value, at: Date.now() })
        if (cache.size > 12) cache.delete(cache.keys().next().value!)
        return value
      })()
      pending.set(path, job)
      try { return await job } finally { pending.delete(path) }
    },
  }
}
