import { publicCatalog, publicData, type PublicPage } from "@/lib/llm-data"
import { SITE_URL } from "@/lib/seo"
import { runtimeVersion } from "./server"

const DATA_CACHE_FRESH_MS = 300_000
const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
}

async function readPage(response: Response, path: string): Promise<PublicPage> {
  if (response.status !== 200 || !response.body) throw new Error(`Page returned ${response.status}`)
  const reader = response.body.getReader(), decoder = new TextDecoder()
  let text = "", bytes = 0
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      bytes += chunk.value.byteLength
      if (bytes > 2_000_000) throw new Error("Page too large")
      text += decoder.decode(chunk.value, { stream: true })
    }
    text += decoder.decode()
  } finally { await reader.cancel() }
  const payload = text.match(/<script id="brawler-page-data" type="application\/json">([^<]+)<\/script>/)?.[1]
  if (!payload) throw new Error("Page has no public payload")
  // This payload comes from our own renderer, not a separately fetched API.
  const page = JSON.parse(payload) as PublicPage
  if (page.path !== path || !["detail", "directory", "condition", "conditions"].includes(page.kind) ||
    (page.kind === "directory" && !Array.isArray(page.entries)) ||
    (page.kind === "conditions" && (!Array.isArray(page.index?.modes) || !Array.isArray(page.index?.maps))) ||
    ((page.kind === "detail" || page.kind === "condition") && (!page.data?.cohorts?.global || !page.data.cohorts.gachi))) throw new Error("Invalid public payload")
  return page
}

export async function dataResponse(request: Request, fetchPage: (request: Request) => Promise<Response>) {
  const url = new URL(request.url)
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { ...SECURITY_HEADERS, Allow: "GET, HEAD" } })
  const match = url.pathname.match(/^\/data\/(brawlers|modes|maps)\/(index|[a-z0-9]+(?:-[a-z0-9]+)*)\.json$/)
  const isLinkedData = url.pathname === "/data/catalog.jsonld"
  const isCatalog = isLinkedData || url.pathname === "/data/index.json"
  if (!match && !isCatalog) return new Response(request.method === "HEAD" ? null : JSON.stringify({ error: "not_found" }), { status: 404, headers: { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } })
  const cache = await caches.open("brawler-pages")
  const cacheKey = new Request(`${url.origin}/__public-data-cache/${runtimeVersion}${url.pathname}`)
  const cached = await cache.match(cacheKey)
  if (cached && Date.now() - Number(cached.headers.get("X-Brawler-Generated")) < DATA_CACHE_FRESH_MS) {
    const headers = new Headers(cached.headers)
    headers.set("Cache-Control", "public, max-age=0, must-revalidate")
    if (request.method === "HEAD") {
      void cached.body?.cancel()
      return new Response(null, { status: cached.status, headers })
    }
    return new Response(cached.body, { status: cached.status, headers })
  }
  const paths = isCatalog ? ["/brawlers", "/modes", "/maps"] : [`/${match![1]}${match![2] === "index" ? "" : `/${match![2]}`}`]
  try {
    const sources = await Promise.all(paths.map(path => fetchPage(new Request(`${url.origin}${path}`, { headers: { Accept: "text/html" } }))))
    const failed = sources.find(response => response.status !== 200)
    if (failed) {
      await Promise.all(sources.map(response => response.body?.cancel()))
      return new Response(request.method === "HEAD" ? null : JSON.stringify({ error: failed.status === 404 ? "not_found" : "statistics_unavailable" }), { status: failed.status, headers: { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } })
    }
    const allLive = sources.every(source => source.headers.get("X-Brawler-Rendering") === "live")
    const generatedValues = sources.map(source => Number(source.headers.get("X-Brawler-Generated") || "0"))
    const generatedAt = allLive && generatedValues.every(v => Number.isFinite(v) && v > 0) ? Math.min(...generatedValues) : 0
    const pages = await Promise.all(sources.map((source, i) => readPage(source, paths[i])))
    const payload = isCatalog ? isLinkedData ? publicCatalog(pages).schema : publicCatalog(pages) : publicData(pages[0])
    const serialized = JSON.stringify(payload)
    const headers: Record<string, string> = {
      ...SECURITY_HEADERS,
      "Content-Type": `${isLinkedData ? "application/ld+json" : "application/json"}; charset=utf-8`,
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Content-Location": `${SITE_URL}${url.pathname}`,
      "X-Robots-Tag": "noindex, follow",
      Link: `<${SITE_URL}/data/catalog.jsonld>; rel="describedby"${isCatalog ? "" : `, <${SITE_URL}${paths[0]}>; rel="canonical"`}`,
      ...(!isCatalog && sources[0].headers.get("X-Brawler-Rendering") ? { "X-Brawler-Rendering": sources[0].headers.get("X-Brawler-Rendering")! } : {}),
      ...(generatedAt > 0 ? { "X-Brawler-Generated": String(generatedAt) } : {}),
    }
    if (generatedAt > 0) {
      await cache.put(cacheKey, new Response(serialized, { headers: { ...headers, "Cache-Control": "public, max-age=300" } })).catch(() => {})
    }
    return new Response(request.method === "HEAD" ? null : serialized, { headers })
  } catch (error) {
    console.error("Public statistics unavailable", url.pathname, String(error))
    return new Response(request.method === "HEAD" ? null : JSON.stringify({ error: "statistics_unavailable" }), { status: 503, headers: { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "60", "X-Robots-Tag": "noindex" } })
  }
}
