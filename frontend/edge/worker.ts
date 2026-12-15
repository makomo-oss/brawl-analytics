import { brawlerEntries, brawlerPage, type BrawlerSnapshot, type CharacterStats } from "@/lib/brawler-page-data"
import { isTierListData } from "@/lib/tier-data"
import { SITE_URL } from "@/lib/seo"
import { renderPage, renderNotFound, escapeHtml, runtimeVersion } from "./server"
import { conditionPage, conditionIndex, conditionPath, MODE_SLUGS, mapSlug, type ConditionEntry, type ConditionIndex } from "@/lib/condition-pages"
import { translateMap, translateMode } from "@/lib/translations"
import type { OverviewPage, RuntimePage } from "./app"
import { dataResponse } from "./public-data"
import { isDraftCategories } from "@/lib/draft-categories"
import { llmsFullTxt, llmsTxt } from "@/lib/llms-txt"
import { ABOUT_REVISED } from "@/lib/about"
import { TERMS_REVISED } from "@/lib/terms"
import { GUIDES, GUIDES_REVISED, isGuideSlug } from "@/lib/guides"
import { normalizeDate } from "@/lib/dates"
import { applyBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { handleContactRequest, type ContactEnv } from "./contact-api"
import {
  LOCALE_COOKIE,
  SET_LANG_PARAM,
  isCrawlerUserAgent,
  isLocale,
  localeFromPath,
  localizePath,
  parseLocaleCookie,
  stripLocalePrefix,
  type Locale,
} from "@/lib/i18n"

// Non-HTML documents generated from the same snapshot and cache as pages.
const TEXT_TYPES: Record<string, string> = { "/sitemap.xml": "application/xml; charset=utf-8", "/llms.txt": "text/plain; charset=utf-8", "/llms-full.txt": "text/plain; charset=utf-8" }
const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}
const contentType = (path: string) => TEXT_TYPES[path] || "text/html; charset=utf-8"
const extraHeaders = (path: string): Record<string, string> => path.startsWith("/llms") ? { ...SECURITY_HEADERS, "X-Robots-Tag": "noindex" } : { ...SECURITY_HEADERS }
function textBody(path: string, index: BrawlerSnapshot, conditions: ConditionIndex) {
  if (Array.isArray(index.catalog)) applyBrawlerCatalog({ brawlers: index.catalog }, { notify: false })
  return path === "/sitemap.xml" ? xml(index, conditions) : path === "/llms.txt" ? llmsTxt(index) : llmsFullTxt(index, conditions)
}

const FRESH_SECONDS = 300
const STALE_SECONDS = 86400
const MAP_CATEGORIES_TTL_MS = 30_000
const API_RETRY_DELAYS_MS = [300, 900] as const
const PAGES_APEX_HOST = "brawl-analytics.pages.dev"
const PAGES_PREVIEW_SUFFIX = `.${PAGES_APEX_HOST}`
const LEGACY_REDIRECTS: Record<string, string> = {
  "/tier-list": "/tier",
  "/tier-list/": "/tier",
  "/dashboard": "/",
  "/dashboard/": "/",
  "/ai-coach": "/companion",
  "/ai-coach/": "/companion",
  "/guide": "/",
  "/guide/": "/",
  "/guide.html": "/",
}
const inFlightInputs = new Map<string, Promise<BrawlerSnapshot>>()
const inFlightMapCategories = new Map<string, Promise<{ type: "global" | "gachi"; maps: { mode: string; id: string }[] }[]>>()

class ApiHttpError extends Error {
  status: number
  constructor(status: number) {
    super(`Statistics API returned ${status}`)
    this.status = status
  }
}

async function readJson(response: Response): Promise<unknown> {
  if (!response.ok || !response.body) {
    await response.body?.cancel()
    throw new ApiHttpError(response.status)
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let text = "", bytes = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > 2_000_000) throw new Error("Statistics response too large")
      text += decoder.decode(value, { stream: true })
    }
    return JSON.parse(text + decoder.decode())
  } finally { await reader.cancel() }
}

function validateSnapshot(value: unknown): asserts value is BrawlerSnapshot {
  if (!value || typeof value !== "object") throw new Error("Invalid statistics")
  const snapshot = value as BrawlerSnapshot
  if (!snapshot.overview || !isTierListData(snapshot.overview.global) || !isTierListData(snapshot.overview.gachi) ||
      !Object.values(snapshot.overview).every(data => Object.values(data.characters).some(row => row.total_matches > 0)) ||
      !snapshot.details?.global || !snapshot.details.gachi || !snapshot.contexts?.global || !snapshot.contexts.gachi) throw new Error("Invalid statistics")
}

async function api(env: Env, path: string, signal = AbortSignal.timeout(45_000)) {
  const base = new URL(env.NEXT_PUBLIC_API_URL)
  if (base.protocol !== "https:" && base.hostname !== "127.0.0.1") throw new Error("Invalid statistics origin")
  const maxAttempts = API_RETRY_DELAYS_MS.length + 1
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const response = await fetch(new URL(path, base), { signal })
      if (attempt < API_RETRY_DELAYS_MS.length && (response.status >= 500 || response.status === 429)) {
        await response.body?.cancel()
        if (signal.aborted) throw new Error("Statistics fetch aborted")
        await new Promise(resolve => setTimeout(resolve, API_RETRY_DELAYS_MS[attempt]))
        continue
      }
      return await readJson(response)
    } catch (error) {
      const nonRetryableHttp = error instanceof ApiHttpError && error.status < 500 && error.status !== 429
      if (attempt >= API_RETRY_DELAYS_MS.length || signal.aborted || nonRetryableHttp) throw error
      await new Promise(resolve => setTimeout(resolve, API_RETRY_DELAYS_MS[attempt]))
    }
  }
  throw new Error("Statistics fetch failed")
}

function cloneSnapshotForManifest(source: BrawlerSnapshot): BrawlerSnapshot {
  return {
    ...source,
    contexts: {
      global: { modes: { ...source.contexts.global.modes }, maps: { ...source.contexts.global.maps } },
      gachi: { modes: { ...source.contexts.gachi.modes }, maps: { ...source.contexts.gachi.maps } },
    },
    mapModes: source.mapModes
      ? { global: { ...source.mapModes.global }, gachi: { ...source.mapModes.gachi } }
      : { global: {}, gachi: {} },
    contextUpdatedAt: source.contextUpdatedAt
      ? {
          global: { modes: { ...source.contextUpdatedAt.global.modes }, maps: { ...source.contextUpdatedAt.global.maps } },
          gachi: { modes: { ...source.contextUpdatedAt.gachi.modes }, maps: { ...source.contextUpdatedAt.gachi.maps } },
        }
      : { global: { modes: {}, maps: {} }, gachi: { modes: {}, maps: {} } },
  }
}

async function inputs(env: Env, signal: AbortSignal): Promise<BrawlerSnapshot> {
  const key = env.NEXT_PUBLIC_API_URL || ""
  const existing = inFlightInputs.get(key)
  if (existing) return cloneSnapshotForManifest(await existing)
  const task = (async () => {
    const cache = await caches.open("brawler-pages")
    const cacheKey = new Request(`${SITE_URL}/__inputs-cache/${runtimeVersion}`)
    try {
      const [index, catalog] = await Promise.all([api(env, "/meta/brawler-pages", signal), api(env, "/meta/brawlers", signal)])
      validateSnapshot(index)
      const rows = catalog && typeof catalog === "object" && "brawlers" in catalog ? catalog.brawlers : null
      if (!Array.isArray(rows) || rows.some(row => !row || typeof row.name !== "string" || typeof row.nameJa !== "string" || typeof row.imageUrl !== "string")) throw new Error("Invalid character catalog")
      index.catalog = rows
      await cache.put(cacheKey, Response.json(index, {
        headers: { "Cache-Control": `public, max-age=${STALE_SECONDS}`, "X-Brawler-Generated": String(Date.now()) },
      })).catch(() => {})
      return index
    } catch (error) {
      const cached = await cache.match(cacheKey)
      if (cached && Date.now() - Number(cached.headers.get("X-Brawler-Generated")) < FRESH_SECONDS * 1000) {
        const fallback = await readJson(cached)
        validateSnapshot(fallback)
        if (Array.isArray(fallback.catalog)) return fallback
      }
      throw error
    }
  })()
  inFlightInputs.set(key, task)
  try {
    return cloneSnapshotForManifest(await task)
  } finally {
    if (inFlightInputs.get(key) === task) inFlightInputs.delete(key)
  }
}

async function overviewPreviews(env: Parameters<PagesFunction<Env>>[0]["env"], origin: string, kind: "home" | "tier"): Promise<OverviewPage["initialMatchups"]> {
  try {
    const page = await readJson(await env.ASSETS.fetch(new Request(`${origin}/__overview-snapshots/${kind}.json`))) as OverviewPage
    if (page.kind === kind && page.initialMatchups?.global && page.initialMatchups.gachi) return page.initialMatchups
  } catch { /* A missing snapshot must not prevent live Tier updates. */ }
  return { global: {}, gachi: {} }
}

async function buildConditionManifest(env: Parameters<PagesFunction<Env>>[0]["env"], origin: string): Promise<ConditionIndex> {
  const value = await readJson(await env.ASSETS.fetch(new Request(`${origin}/__condition-snapshots/index.json`))) as ConditionIndex
  if (!Array.isArray(value.modes) || !Array.isArray(value.maps) || [...value.modes, ...value.maps].some(entry => !/^\/(?:modes|maps)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.path) || !entry.ids || !Array.isArray(entry.modeIds))) throw new Error("Invalid condition directory")
  return value
}

async function eligibleMapLinkChecker(
  env: Parameters<PagesFunction<Env>>[0]["env"],
  origin: string,
): Promise<((id: string) => boolean) | undefined> {
  try {
    const cache = await caches.open("brawler-pages")
    const stored = await cache.match(new Request(`${origin}/__condition-index/${runtimeVersion}`))
    const directory = stored ? await readJson(stored) as ConditionIndex : await buildConditionManifest(env, origin)
    if (!Array.isArray(directory?.maps)) return undefined
    const eligibleMapPaths = new Set(directory.maps.map(entry => entry.path))
    return (id: string) => {
      const path = conditionPath("maps", id)
      return Boolean(path && eligibleMapPaths.has(path))
    }
  } catch {
    return undefined
  }
}

async function conditionManifest(
  env: Parameters<PagesFunction<Env>>[0]["env"],
  origin: string,
  signal: AbortSignal,
  preloadedIndex?: BrawlerSnapshot,
): Promise<{ index: ConditionIndex; complete: boolean }> {
  const cache = await caches.open("brawler-pages")
  const key = new Request(`${origin}/__condition-index/${runtimeVersion}`)
  const cached = await cache.match(key)
  if (cached && Date.now() - Number(cached.headers.get("X-Brawler-Generated")) < FRESH_SECONDS * 1000) {
    return { index: await readJson(cached) as ConditionIndex, complete: true }
  }
  const snapshot = preloadedIndex ? cloneSnapshotForManifest(preloadedIndex) : await inputs(env, signal)
  const jobs: { type: "global" | "gachi"; kind: "modes" | "maps"; id: string }[] = []
  for (const type of ["global", "gachi"] as const) {
    const categories = await api(env, `/meta/categories?type=${type}`, signal) as { mode_to_maps: Record<string, string[]> }
    if (!categories?.mode_to_maps || Object.values(categories.mode_to_maps).some(ids => !Array.isArray(ids) || ids.some(id => typeof id !== "string"))) throw new Error("Invalid condition inventory")
    const mapModes: Record<string, string[]> = {}
    const modes = Object.keys(categories.mode_to_maps).filter(id => MODE_SLUGS[id])
    for (const mode of modes) for (const id of categories.mode_to_maps[mode]) (mapModes[id] ||= []).push(mode)
    snapshot.mapModes ||= { global: {}, gachi: {} }
    snapshot.mapModes[type] = mapModes
    snapshot.contextUpdatedAt ||= { global: { modes: {}, maps: {} }, gachi: { modes: {}, maps: {} } }
    for (const kind of ["modes", "maps"] as const) for (const id of kind === "modes" ? modes : Object.keys(mapModes)) jobs.push({ type, kind, id })
  }
  const signature = JSON.stringify([cached?.headers.get("X-Brawler-Generated") || "initial", snapshot.mapModes, Object.values(snapshot.overview).map(data => data.updated_at), jobs])
  const generation = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(signature)))].map(byte => byte.toString(16).padStart(2, "0")).join("")
  const chunkSize = 16
  let fetchedChunk = false
  for (let offset = 0; offset < jobs.length; offset += chunkSize) {
    const chunkKey = new Request(`${origin}/__condition-index/${runtimeVersion}/${generation}/${offset}`)
    const stored = await cache.match(chunkKey)
    if (!stored && fetchedChunk) {
      return {
        index: cached ? await readJson(cached) as ConditionIndex : await buildConditionManifest(env, origin),
        complete: false,
      }
    }
    type Scope = typeof jobs[number] & { characters: Record<string, CharacterStats>; updatedAt: string | null }
    let scopes: Scope[]
    if (stored) scopes = await readJson(stored) as Scope[]
    else {
      const rows = jobs.slice(offset, offset + chunkSize)
      scopes = []
      const consume = async () => {
        while (rows.length) {
          const row = rows.shift()!
          const data = await api(env, `/meta/tier-list?type=${row.type}&rank_tier=all&sub_type=${row.kind === "modes" ? "mode" : "map"}&id=${encodeURIComponent(row.id)}&include_details=false`, signal)
          if (!isTierListData(data) || Object.values(data.characters).some(stats => !Number.isFinite(stats.total_matches) || stats.total_matches < 0 || typeof stats.sample_sufficient !== "boolean")) throw new Error("Invalid condition inventory statistics")
          const characters: Record<string, CharacterStats> = {}
          for (const [name, stats] of Object.entries(data.characters)) {
            if (stats.total_matches > 0) {
              characters[name] = {
                score: stats.score,
                win_rate: stats.win_rate,
                use_rate: stats.use_rate,
                total_matches: stats.total_matches,
                sample_sufficient: stats.sample_sufficient === true,
              }
            }
          }
          scopes.push({ ...row, characters, updatedAt: data.updated_at })
        }
      }
      await Promise.all([consume(), consume()])
      await cache.put(chunkKey, Response.json(scopes, { headers: { "Cache-Control": `public, max-age=${STALE_SECONDS}` } }))
      fetchedChunk = true
    }
    for (const row of scopes) {
      snapshot.contexts[row.type][row.kind][row.id] = row.characters
      snapshot.contextUpdatedAt![row.type][row.kind][row.id] = row.updatedAt
    }
  }
  const index = conditionIndex(snapshot)
  await cache.put(key, Response.json(index, { headers: { "Cache-Control": `public, max-age=${STALE_SECONDS}`, "X-Brawler-Generated": String(Date.now()) } }))
  return { index, complete: true }
}

async function cachedMapCategories(
  env: Parameters<PagesFunction<Env>>[0]["env"],
  origin: string,
  signal: AbortSignal,
): Promise<{ type: "global" | "gachi"; maps: { mode: string; id: string }[] }[]> {
  const cache = await caches.open("brawler-pages")
  const cacheKey = new Request(`${origin}/__map-categories/${runtimeVersion}`)
  const cached = await cache.match(cacheKey)
  if (cached && Date.now() - Number(cached.headers.get("X-Brawler-Generated")) < MAP_CATEGORIES_TTL_MS) {
    return await readJson(cached) as { type: "global" | "gachi"; maps: { mode: string; id: string }[] }[]
  }
  const flightKey = `${origin}:${env.NEXT_PUBLIC_API_URL || ""}`
  const existing = inFlightMapCategories.get(flightKey)
  if (existing) return await existing
  const task = (async () => {
    try {
      const categories = await Promise.all((["global", "gachi"] as const).map(async type => {
        const data = await api(env, `/meta/categories?type=${type}`, signal) as { mode_to_maps: Record<string, string[]> }
        if (!data?.mode_to_maps || Object.values(data.mode_to_maps).some(maps => !Array.isArray(maps) || maps.some(id => typeof id !== "string"))) throw new Error("Invalid map categories")
        return { type, maps: Object.entries(data.mode_to_maps).filter(([mode]) => MODE_SLUGS[mode]).flatMap(([mode, maps]) => maps.map(id => ({ mode, id }))) }
      }))
      await cache.put(
        cacheKey,
        Response.json(categories, {
          headers: { "Cache-Control": `public, max-age=${STALE_SECONDS}`, "X-Brawler-Generated": String(Date.now()) },
        }),
      ).catch(() => {})
      return categories
    } catch (error) {
      if (cached && Date.now() - Number(cached.headers.get("X-Brawler-Generated")) < STALE_SECONDS * 1000) {
        return await readJson(cached) as { type: "global" | "gachi"; maps: { mode: string; id: string }[] }[]
      }
      throw error
    }
  })()
  inFlightMapCategories.set(flightKey, task)
  try {
    return await task
  } finally {
    if (inFlightMapCategories.get(flightKey) === task) inFlightMapCategories.delete(flightKey)
  }
}

async function liveCondition(
  env: Parameters<PagesFunction<Env>>[0]["env"],
  origin: string,
  basePath: string,
  localizedPath: string,
  locale: Locale,
  signal: AbortSignal,
): Promise<{ page: RuntimePage; complete: boolean } | null> {
  const kind = basePath.startsWith("/modes") ? "modes" : "maps"
  if (basePath === `/${kind}`) {
    const manifest = await conditionManifest(env, origin, signal)
    return { page: { kind: "conditions", path: localizedPath, locale, category: kind, index: manifest.index }, complete: manifest.complete }
  }
  const cache = await caches.open("brawler-pages")
  const stored = await cache.match(new Request(`${origin}/__condition-index/${runtimeVersion}`))
  const directory = stored ? await readJson(stored) as ConditionIndex : await buildConditionManifest(env, origin)
  let entry = directory[kind].find(row => row.path === basePath)
  if (!entry && kind === "modes") {
    const id = Object.keys(MODE_SLUGS).find(id => basePath === `/modes/${MODE_SLUGS[id]}`)
    if (id) entry = { kind, path: basePath, slug: MODE_SLUGS[id], label: translateMode(id), ids: { global: id, ...(!["soloShowdown", "duoShowdown"].includes(id) ? { gachi: id } : {}) }, modeIds: [id], updatedAt: null }
  }
  if (!entry && kind === "maps") {
    const categories = await cachedMapCategories(env, origin, signal)
    const resolved: ConditionEntry = { kind, path: basePath, slug: basePath.split("/").pop()!, label: "", ids: {}, modeIds: [], updatedAt: null }
    for (const { type, maps } of categories) for (const { mode, id } of maps.filter(row => mapSlug(row.id) === resolved.slug)) {
      if (resolved.ids[type] && resolved.ids[type] !== id) throw new Error("Duplicate map URL")
      resolved.ids[type] = id; resolved.label = translateMap(id); resolved.modeIds = [...new Set([...resolved.modeIds, mode])]
    }
    if (resolved.label) entry = resolved
  }
  if (!entry) return null
  const selected = entry
  const [snapshot, tiers] = await Promise.all([inputs(env, signal), Promise.all((["global", "gachi"] as const).map(async type => {
    const id = selected.ids[type]
    if (!id) return null
    const data = await api(env, `/meta/tier-list?type=${type}&rank_tier=all&sub_type=${kind === "modes" ? "mode" : "map"}&id=${encodeURIComponent(id)}&include_details=false`, signal)
    if (!isTierListData(data) || Object.values(data.characters).some(row => ![row.score, row.win_rate, row.use_rate, row.total_matches].every(Number.isFinite) || row.total_matches < 0 || (row.sample_sufficient !== undefined && typeof row.sample_sufficient !== "boolean"))) throw new Error("Invalid condition statistics")
    return { type, id, data }
  }))])
  for (const tier of tiers) if (tier) {
    snapshot.contexts[tier.type][kind][tier.id] = tier.data.characters as Record<string, CharacterStats>
    snapshot.contextUpdatedAt ||= { global: { modes: {}, maps: {} }, gachi: { modes: {}, maps: {} } }
    snapshot.contextUpdatedAt[tier.type][kind][tier.id] = tier.data.updated_at
  }
  return { page: { kind: "condition", path: localizedPath, locale, data: conditionPage(snapshot, selected, directory) }, complete: true }
}

function sitemapUrlPair(basePath: string, lastmod?: string | null): string {
  const jaUrl = `${SITE_URL}${basePath}`
  const enUrl = `${SITE_URL}${localizePath(basePath, "en")}`
  const links = `<xhtml:link rel="alternate" hreflang="ja" href="${escapeHtml(jaUrl)}"/><xhtml:link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${escapeHtml(enUrl)}"/>`
  const lm = lastmod ? `<lastmod>${escapeHtml(lastmod)}</lastmod>` : ""
  return `<url><loc>${escapeHtml(jaUrl)}</loc>${lm}${links}</url><url><loc>${escapeHtml(enUrl)}</loc>${lm}${links}</url>`
}

function xml(index: BrawlerSnapshot, conditions: ConditionIndex = { modes: [], maps: [] }) {
  const paths = ["/", "/tier", "/player", "/companion", "/brawlers", "/modes", "/maps", "/guides", "/about", "/terms"]
  const entries = brawlerEntries(index).filter(entry => Object.values(index.overview).some(data => data.characters[entry.name]?.sample_sufficient))
  const dates = Object.values(index.overview).flatMap(data => {
    const raw = data.updated_at
    if (!raw) return []
    const stamp = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`)
    return Number.isFinite(stamp) ? [new Date(stamp).toISOString()] : []
  }).sort().reverse()
  const conditionUrls = [...conditions.modes, ...conditions.maps].map(entry => sitemapUrlPair(entry.path, entry.updatedAt)).join("")
  const guideUrls = GUIDES.map(guide => sitemapUrlPair(`/guides/${guide.slug}`, guide.updatedAt)).join("")
  const cohortDate = (type: "global" | "gachi") => normalizeDate(index.overview[type].updated_at)
  const lastmod: Record<string, string | null | undefined> = { "/": cohortDate("gachi"), "/tier": cohortDate("global"), "/brawlers": dates[0], "/modes": dates[0], "/maps": dates[0], "/guides": GUIDES_REVISED, "/about": ABOUT_REVISED, "/terms": TERMS_REVISED }
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${paths.map(path => sitemapUrlPair(path, lastmod[path])).join("")}${guideUrls}${conditionUrls}${entries.map(entry => sitemapUrlPair(`/brawlers/${entry.slug}`, dates[0])).join("")}</urlset>`
}

function renderedDocumentPath(path: string): string {
  if (path === "/") return "/__rendered-pages/index.document"
  if (path === "/en") return "/__rendered-pages/en/index.document"
  return `/__rendered-pages${path}.document`
}

async function handleRoute(
  request: Request,
  url: URL,
  env: Parameters<PagesFunction<Env>>[0]["env"],
  ctx: ExecutionContext,
): Promise<Response> {
    const locale = localeFromPath(url.pathname)
    const rawBasePath = stripLocalePrefix(url.pathname)
    const hasQuery = url.search.length > 0
    const withQueryRobots = (headers: Record<string, string>) =>
      hasQuery && !("X-Robots-Tag" in headers) ? { ...headers, "X-Robots-Tag": "noindex, follow" } : headers
    const notFoundResponse = () => new Response(request.method === "HEAD" ? null : renderNotFound(locale), {
      status: 404,
      headers: { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, follow" },
    })

    // Handle explicit language switch (?set_lang=ja|en): set preference cookie and redirect cleanly.
    if (request.method === "GET" || request.method === "HEAD") {
      const setLang = url.searchParams.get(SET_LANG_PARAM)
      if (isLocale(setLang)) {
        const nextParams = new URLSearchParams(url.searchParams)
        nextParams.delete(SET_LANG_PARAM)
        const targetPath = localizePath(rawBasePath, setLang)
        const nextSearch = nextParams.toString() ? `?${nextParams.toString()}` : ""
        const secureAttr = url.protocol === "https:" ? "; Secure" : ""
        return new Response(null, {
          status: 302,
          headers: {
            ...SECURITY_HEADERS,
            Location: `${url.origin}${targetPath}${nextSearch}`,
            "Set-Cookie": `${LOCALE_COOKIE}=${setLang}; Path=/; Max-Age=31536000; SameSite=Lax${secureAttr}`,
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, follow",
            Vary: "Accept-Language, Cookie",
          },
        })
      }

      // The old /dashboard?tag=... player links now live at /player?tag=...; without a tag they still go home.
      const legacyTarget = /^\/dashboard\/?$/.test(rawBasePath) && url.searchParams.get("tag")?.trim()
        ? "/player"
        : LEGACY_REDIRECTS[rawBasePath]
      if (legacyTarget) {
        return new Response(null, {
          status: 301,
          headers: { ...SECURITY_HEADERS, Location: `${url.origin}${localizePath(legacyTarget, locale)}${url.search}`, "Cache-Control": "public, max-age=3600" },
        })
      }
      const legacyPlayerMatch = rawBasePath.match(/^\/player\/([^/]+)\/?$/)
      if (legacyPlayerMatch) {
        let rawTag = legacyPlayerMatch[1]
        try { rawTag = decodeURIComponent(rawTag) } catch { /* preserve raw segment if malformed */ }
        return new Response(null, {
          status: 301,
          headers: { ...SECURITY_HEADERS, Location: `${url.origin}${localizePath("/player", locale)}?tag=${encodeURIComponent(rawTag)}`, "Cache-Control": "public, max-age=3600" },
        })
      }
    }

    if (url.pathname.startsWith("/data/")) return dataResponse(request, source => worker.fetch(source, env, ctx))
    const isTextAsset = locale === "ja" && !!TEXT_TYPES[url.pathname]
    const isCondition = /^\/(?:modes|maps)(?:\/|$)/.test(rawBasePath)
    const isOverview = rawBasePath === "/" || /^\/tier\/?$/.test(rawBasePath)
    const isTool = /^\/(?:player|about|privacy|contact|terms)\/?$/.test(rawBasePath)
    const isGuideRoute = rawBasePath === "/guides" || rawBasePath.startsWith("/guides/")
    const isCompanion = /^\/companion\/?$/.test(rawBasePath)
    const isBrawlerRoute = rawBasePath === "/brawlers" || rawBasePath.startsWith("/brawlers/")
    const isHtmlPage = isTool || isGuideRoute || isCompanion || isOverview || isCondition || isBrawlerRoute
    const isDynamic = isHtmlPage || isTextAsset
    if (!isDynamic) {
      if (rawBasePath === "/404.html" || rawBasePath === "/_not-found" || rawBasePath === "/_not-found.html") return notFoundResponse()
      if (locale === "en") return notFoundResponse()
      const asset = await env.ASSETS.fetch(request)
      if (asset.status === 404) {
        await asset.body?.cancel()
        return notFoundResponse()
      }
      return asset
    }
    if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } })
    const path = url.pathname === "/" ? "/" : url.pathname.replace(/\/$/, "")
    if (path !== url.pathname) return Response.redirect(`${url.origin}${path}${url.search}`, 308)
    const basePath = stripLocalePrefix(path)

    // Japanese URLs are never redirected based on a guessed language or country, so
    // crawlers and Google tools (AdSense preview, URL inspection) always get the page
    // they asked for. Visitors whose browser prefers English see a client-side banner
    // instead (LanguageSuggestion). Only an explicit choice (?set_lang=en cookie) redirects.
    if (locale === "ja" && isHtmlPage && request.method === "GET") {
      const userAgent = request.headers.get("User-Agent")
      if (!isCrawlerUserAgent(userAgent)) {
        const cookieLocale = parseLocaleCookie(request.headers.get("Cookie"))
        const shouldRedirectToEn = cookieLocale === "en"
        if (shouldRedirectToEn) {
          const enTarget = localizePath(basePath, "en")
          return new Response(null, {
            status: 302,
            headers: {
              ...SECURITY_HEADERS,
              Location: `${url.origin}${enTarget}${url.search}`,
              "Cache-Control": "private, no-store",
              Vary: "Cookie",
            },
          })
        }
      }
    }

    if (isTool) {
      const document = await env.ASSETS.fetch(new Request(`${url.origin}${renderedDocumentPath(path)}`))
      const headers = withQueryRobots({ ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate", Vary: "Accept-Language, Cookie" })
      if (request.method === "HEAD") {
        await document.body?.cancel()
        return new Response(null, { headers })
      }
      if (!document.ok) await document.body?.cancel()
      const body = document.ok
        ? document.body
        : renderPage(
            basePath === "/about"
              ? { kind: "about", path, locale }
              : basePath === "/privacy"
                ? { kind: "privacy", path, locale }
                : basePath === "/contact"
                  ? { kind: "contact", path, locale }
                  : basePath === "/terms"
                    ? { kind: "terms", path, locale }
                    : { kind: "player", path, locale },
          )
      return new Response(body, { headers })
    }
    if (isGuideRoute) {
      if (basePath !== "/guides") {
        const slug = basePath.slice("/guides/".length)
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !isGuideSlug(slug)) return notFoundResponse()
      }
      const document = await env.ASSETS.fetch(new Request(`${url.origin}${renderedDocumentPath(path)}`))
      const headers = withQueryRobots({ ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate", Vary: "Accept-Language, Cookie" })
      if (request.method === "HEAD") {
        await document.body?.cancel()
        return new Response(null, { headers })
      }
      if (!document.ok) await document.body?.cancel()
      const body = document.ok
        ? document.body
        : basePath === "/guides"
          ? renderPage({ kind: "guides", path, locale })
          : renderPage({ kind: "guide", path, locale, slug: basePath.slice("/guides/".length) })
      return new Response(body, { headers })
    }
    if (!/^\/(?:brawlers|modes|maps)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(basePath) && !isTextAsset && !isOverview && !isCompanion) return notFoundResponse()
    const key = new Request(`${url.origin}/__brawler-cache/${runtimeVersion}${path}`)
    const cache = await caches.open("brawler-pages")
    let cached = await cache.match(key)
    const fresh = cached && Date.now() - Number(cached.headers.get("X-Brawler-Generated")) < FRESH_SECONDS * 1000
    const serve = (response: Response) => {
      const headers = new Headers(response.headers)
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
        if (!headers.has(k)) headers.set(k, v)
      }
      if (hasQuery && !headers.has("X-Robots-Tag")) headers.set("X-Robots-Tag", "noindex, follow")
      if (isHtmlPage && !headers.has("Vary")) headers.set("Vary", "Accept-Language, Cookie")
      headers.set("Cache-Control", "public, max-age=0, must-revalidate")
      if (request.method === "HEAD") {
        void response.body?.cancel()
        return new Response(null, { status: response.status, headers })
      }
      return new Response(response.body, { status: response.status, headers })
    }
    if (cached && fresh) return serve(cached)
    const regenerate = async (signal: AbortSignal) => {
      let body: string
      let manifestComplete = true
      if (isCompanion) {
        const categories = await api(env, "/meta/categories?type=gachi", signal)
        if (!isDraftCategories(categories)) throw new Error("Invalid draft categories")
        body = renderPage({ kind: "companion", path, locale, categories })
      } else if (isCondition) {
        const result = await liveCondition(env, url.origin, basePath, path, locale, signal)
        if (!result) return notFoundResponse()
        manifestComplete = result.complete
        body = renderPage(result.page)
      } else {
        const index = await inputs(env, signal)
        if (isOverview) {
          const initialMatchups = await overviewPreviews(env, url.origin, basePath === "/" ? "home" : "tier")
          body = renderPage({
            ...(basePath === "/"
              ? { kind: "home" as const, path, locale }
              : { kind: "tier" as const, path, locale, gachiTierData: index.overview.gachi }),
            tierData: index.overview[basePath === "/" ? "gachi" : "global"],
            initialMatchups,
            catalog: index.catalog,
          })
        }
        else if (isTextAsset) {
          const manifest = await conditionManifest(env, url.origin, signal, index)
          manifestComplete = manifest.complete
          body = textBody(path, index, manifest.index)
        }
        else if (basePath === "/brawlers") body = renderPage({ kind: "directory", path, locale, entries: brawlerEntries(index) })
        else {
          const entry = brawlerEntries(index).find(entry => basePath === `/brawlers/${entry.slug}`)
          if (!entry) {
            return notFoundResponse()
          }
          let snapshot: BrawlerSnapshot
          try {
            snapshot = await api(env, `/meta/brawler-pages/${encodeURIComponent(entry.name)}`, signal) as BrawlerSnapshot
          } catch (error) {
            if (error instanceof ApiHttpError && error.status === 404) return notFoundResponse()
            throw error
          }
          validateSnapshot(snapshot)
          snapshot.catalog = index.catalog
          const isLinkableMap = await eligibleMapLinkChecker(env, url.origin)
          const data = brawlerPage(snapshot, entry.slug, isLinkableMap)
          if (!data) return notFoundResponse()
          body = renderPage({ kind: "detail", path, locale, data })
        }
      }
      const generatedAt = manifestComplete ? String(Date.now()) : "0"
      const response = new Response(body, { headers: {
        "Content-Type": contentType(path), ...extraHeaders(path),
        "Cache-Control": `public, max-age=${STALE_SECONDS}`,
        "X-Brawler-Generated": generatedAt, "X-Brawler-Rendering": "live",
      } })
      if (manifestComplete) {
        await cache.put(key, response.clone()).catch((error: unknown) => console.error("Character cache write failed", String(error)))
      }
      return response
    }
    if (!cached) {
      try {
        if (isCondition && basePath !== "/modes" && basePath !== "/maps") {
          const inventory = await buildConditionManifest(env, url.origin)
          if (![...inventory.modes, ...inventory.maps].some(entry => entry.path === basePath)) throw new Error("No eligible build fallback")
        }
        const document = isTextAsset ? null : await env.ASSETS.fetch(new Request(`${url.origin}${renderedDocumentPath(path)}`))
        if (document && !document.ok) await document.body?.cancel()
        if (document?.ok) {
          cached = new Response(document.body, { headers: { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8", "Cache-Control": `public, max-age=${STALE_SECONDS}`, "X-Brawler-Generated": "0", "X-Brawler-Rendering": "snapshot" } })
        } else if (isCompanion) {
          const page = await readJson(await env.ASSETS.fetch(new Request(`${url.origin}/__companion-snapshots/index.json`))) as RuntimePage
          if (page.kind !== "companion" || page.path !== basePath || !isDraftCategories(page.categories)) throw new Error("Invalid draft snapshot")
          cached = new Response(renderPage({ ...page, path, locale }), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": `public, max-age=${STALE_SECONDS}`, "X-Brawler-Generated": "0", "X-Brawler-Rendering": "snapshot" } })
        } else if (isOverview) {
          const page = await readJson(await env.ASSETS.fetch(new Request(`${url.origin}/__overview-snapshots/${basePath === "/" ? "home" : "tier"}.json`))) as import("./app").OverviewPage
          if (page.path !== basePath || page.kind !== (basePath === "/" ? "home" : "tier") || !isTierListData(page.tierData) || !page.initialMatchups) throw new Error("Invalid overview snapshot")
          cached = new Response(renderPage({ ...page, path, locale }), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": `public, max-age=${STALE_SECONDS}`, "X-Brawler-Generated": "0", "X-Brawler-Rendering": "snapshot" } })
        } else if (isCondition) {
          const page = await readJson(await env.ASSETS.fetch(new Request(`${url.origin}/__condition-snapshots${basePath}.json`))) as RuntimePage
          if (page.path !== basePath || !["condition", "conditions"].includes(page.kind)) throw new Error("Invalid condition snapshot")
          cached = new Response(renderPage({ ...page, path, locale }), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": `public, max-age=${STALE_SECONDS}`, "X-Brawler-Generated": "0", "X-Brawler-Rendering": "snapshot" } })
        } else {
          const assetName = basePath.startsWith("/brawlers/") ? basePath.slice("/brawlers/".length) : "index"
          const snapshot = await readJson(await env.ASSETS.fetch(new Request(`${url.origin}/__brawler-snapshots/${assetName}.json`)))
          validateSnapshot(snapshot)
          const isLinkableMap = basePath.startsWith("/brawlers/") ? await eligibleMapLinkChecker(env, url.origin) : undefined
          const data = basePath.startsWith("/brawlers/") ? brawlerPage(snapshot, assetName, isLinkableMap) : null
          const body = isTextAsset ? textBody(path, snapshot, await buildConditionManifest(env, url.origin)) : basePath === "/brawlers" ? renderPage({ kind: "directory", path, locale, entries: brawlerEntries(snapshot) }) : data ? renderPage({ kind: "detail", path, locale, data }) : null
          if (body) cached = new Response(body, { headers: {
            "Content-Type": contentType(path), ...extraHeaders(path),
            "Cache-Control": `public, max-age=${STALE_SECONDS}`,
            "X-Brawler-Generated": "0", "X-Brawler-Rendering": "snapshot",
          } })
        }
      } catch { /* New characters have no build snapshot: fetch them live. */ }
    }
    if (cached) {
      const fallback = cached.clone()
      ctx.waitUntil((async () => {
        if (fallback.headers.get("X-Brawler-Rendering") === "snapshot") await cache.put(key, fallback).catch((error: unknown) => console.error("Character snapshot cache write failed", String(error)))
        await regenerate(AbortSignal.timeout(25_000))
      })().catch((error: unknown) => console.error("Character refresh failed", path, String(error))))
      return serve(cached)
    }
    try {
      return serve(await regenerate(AbortSignal.timeout(45_000)))
    } catch (error) {
      console.error("Character page unavailable", path, String(error))
      if (cached) return serve(cached)
      const unavailableMsg = locale === "en"
        ? "Unable to load statistics right now. Please try again shortly."
        : "集計データを取得できませんでした。時間をおいて再度お試しください。"
      return new Response(unavailableMsg, { status: 503, headers: { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "60", "X-Robots-Tag": "noindex" } })
    }
}

const worker = {
  async fetch(request: Request, env, ctx): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === "/api/contact") return handleContactRequest(request, env as ContactEnv)
    if (url.hostname === PAGES_APEX_HOST && (request.method === "GET" || request.method === "HEAD")) {
      return new Response(null, {
        status: 301,
        headers: {
          ...SECURITY_HEADERS,
          Location: `${SITE_URL}${url.pathname}${url.search}`,
          "X-Robots-Tag": "noindex",
          "Cache-Control": "public, max-age=3600",
        },
      })
    }
    const response = await handleRoute(request, url, env, ctx)
    if (url.hostname.endsWith(PAGES_PREVIEW_SUFFIX)) {
      const headers = new Headers(response.headers)
      headers.set("X-Robots-Tag", "noindex, nofollow")
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
    }
    return response
  },
} satisfies ExportedHandler<Parameters<PagesFunction<Env>>[0]["env"]>
export default worker
