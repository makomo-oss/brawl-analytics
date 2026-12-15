import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { build } from "esbuild"
import { fileURLToPath } from "node:url"

const conditionBundle = await build({ entryPoints: ["src/lib/condition-pages.ts"], bundle: true, format: "esm", platform: "node", write: false })
const { conditionIndex, conditionPage, conditionSchema, isEligibleConditionScope, mapSlug } = await import(`data:text/javascript;base64,${Buffer.from(conditionBundle.outputFiles[0].contents).toString("base64")}`)
const snapshot = JSON.parse(await readFile(".seo-data/brawler-pages.json", "utf8"))
const index = conditionIndex(snapshot)
const entries = [...index.modes, ...index.maps]
assert.equal(index.modes.length, 8)
assert.equal(new Set(entries.map(row => row.path)).size, entries.length)
assert.equal(mapSlug("gachi_Belle's Rock"), "belles-rock")
assert.equal(isEligibleConditionScope(undefined), false)
assert.equal(isEligibleConditionScope({}), false)
const makeScopeRows = (count, perCharMatches, isSufficient = true) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`char${i}`, { score: 55, win_rate: 52, use_rate: 2, total_matches: perCharMatches, sample_sufficient: isSufficient }]))
assert.equal(isEligibleConditionScope(makeScopeRows(4, 600, true)), false, "Fewer than 5 sufficient brawlers must be ineligible")
assert.equal(isEligibleConditionScope(makeScopeRows(5, 399, true)), false, "Fewer than 2000 total matches must be ineligible")
assert.equal(isEligibleConditionScope(makeScopeRows(5, 400, true)), true, "Exactly 5 sufficient brawlers and 2000 matches must be eligible")
assert.equal(isEligibleConditionScope(makeScopeRows(5, 400, false)), false, "Insufficient rows must not qualify")
const tiny = structuredClone(snapshot)
for (const type of ["global", "gachi"]) for (const kind of ["modes", "maps"]) for (const rows of Object.values(tiny.contexts[type][kind])) for (const row of Object.values(rows)) row.sample_sufficient = false
assert.deepEqual(conditionIndex(tiny), { modes: [], maps: [] })
for (const entry of entries) {
  const page = conditionPage(snapshot, entry, index)
  assert(Object.values(page.cohorts).some(cohort => isEligibleConditionScope(cohort.rows)))
  const schema = conditionSchema(page)
  const visible = page.cohorts.global.rows.length ? page.cohorts.global.rows : page.cohorts.gachi.rows
  assert.deepEqual(schema["@graph"][1].mainEntity.itemListElement.map(row => row.name), visible.map(row => row.nameJa))
  assert(page.related.every(row => entries.some(entry => entry.path === row.path)))
}
const bundle = await build({ entryPoints: ["edge/worker.ts"], bundle: true, format: "esm", platform: "browser", jsx: "automatic", tsconfig: "tsconfig.json", write: false,
  alias: Object.fromEntries(["link", "image", "navigation"].map(name => [`next/${name}`, fileURLToPath(new URL(`../edge/${name}.tsx`, import.meta.url))])), define: { "process.env.NODE_ENV": '"production"' } })
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString("base64")}`)
const original = { fetch: globalThis.fetch, caches: globalThis.caches, now: Date.now }
let fetchCount = 0
let now = 1_800_000_000_000, held = null, sufficient = true, offline = false
let inventoryOffline = false, transientFailures = 0
const requestedPaths = []
Date.now = () => now
const cache = new Map(), pending = []
globalThis.caches = { open: async () => ({ match: async request => cache.get(request.url)?.clone(), put: async (request, response) => cache.set(request.url, response.clone()) }) }
const ctx = { waitUntil: promise => pending.push(promise) }
const env = { NEXT_PUBLIC_API_URL: "https://test-statistics.example", ASSETS: { fetch: async request => {
  const path = new URL(request.url).pathname
  // Simulate a stale export left by a previous deployment. This URL is absent
  // from the current build inventory and must be evaluated against live data.
  if (path === "/__rendered-pages/maps/future-arena.document") return new Response('<title>Retired export</title><meta name="robots" content="index, follow">')
  try { return new Response(await readFile(`out${path}`), { headers: { "Content-Type": path.endsWith(".json") ? "application/json" : "text/html" } }) }
  catch { return new Response("<h1>404</h1>", { status: 404 }) }
} } }
globalThis.fetch = async input => {
  fetchCount++
  if (held) await held
  if (offline) return new Response("offline", { status: 503 })
  if (transientFailures > 0) { transientFailures--; return new Response("transient 503", { status: 503 }) }
  const url = new URL(input), type = url.searchParams.get("type") || "global"
  requestedPaths.push(url.pathname)
  if (url.pathname === "/meta/brawlers") return Response.json({ brawlers: snapshot.catalog })
  if (url.pathname === "/meta/categories") {
    if (inventoryOffline) return new Response("inventory unavailable", { status: 503 })
    const mode_to_maps = Object.fromEntries(index.modes.filter(row => row.ids[type]).map(row => [row.ids[type], []]))
    for (const [id, modes] of Object.entries(snapshot.mapModes[type])) for (const mode of modes) if (mode_to_maps[mode]) mode_to_maps[mode].push(id)
    ;(mode_to_maps.brawlBall ||= []).push("Future Arena", "Low Sample Arena")
    return Response.json({ mode_to_maps })
  }
  if (url.pathname === "/meta/tier-list") {
    const kind = url.searchParams.get("sub_type") === "mode" ? "modes" : "maps", id = url.searchParams.get("id")
    const sampleKeys = Object.keys(snapshot.overview[type].characters).slice(0, 5)
    const futureCharacters = Object.fromEntries(sampleKeys.map(name => [name, { ...snapshot.overview[type].characters[name], total_matches: 500, sample_sufficient: sufficient }]))
    const lowSampleCharacters = Object.fromEntries(sampleKeys.slice(0, 2).map(name => [name, { ...snapshot.overview[type].characters[name], total_matches: 150, sample_sufficient: true }]))
    const characters = id === "Future Arena" ? futureCharacters : id === "Low Sample Arena" ? lowSampleCharacters : (snapshot.contexts[type][kind][id] || {})
    return Response.json({ tiers: { A: Object.keys(characters) }, characters, updated_at: "2026-10-05T12:00:00Z", metrics: { analyzed_matches: 1000 } })
  }
  return Response.json({ ...snapshot, details: { global: {}, gachi: {} }, contexts: { global: { modes: {}, maps: {} }, gachi: { modes: {}, maps: {} } } })
}
const request = (path, method = "GET") => worker.fetch(new Request(`https://example.com${path}`, { method }), env, ctx)
const drain = async () => { await Promise.all(pending.splice(0)) }
try {
  let release
  held = new Promise(resolve => { release = resolve })
  const cold = await Promise.race([request("/modes/brawl-ball"), new Promise((_, reject) => setTimeout(() => reject(new Error("Cold page waited for API")), 150))])
  assert.equal(cold.status, 200)
  assert.equal(cold.headers.get("X-Brawler-Rendering"), "snapshot")
  const html = await cold.text()
  assert.match(html, /href="\/brawlers\/amber"/)
  assert.match(html, /id="global-panel"/); assert.match(html, /id="gachi-panel"/)
  assert.match(html, /CollectionPage/); assert.match(html, /ItemList/); assert.match(html, /FAQPage/)
  assert.match(html, /おすすめ最強キャラ TOP/)
  assert.match(html, /BAN・ピック提案を使う/)
  assert.match(html, /<a href="\/companion\?mode=brawlBall"[^>]*rel="nofollow"/)
  assert.match(html, /rel="canonical" href="https:\/\/brawl-lab.sozai-hub.com\/modes\/brawl-ball"/)
  assert.doesNotMatch(html, /self\.__next_f/)
  release(); held = null; await drain()
  assert.equal((await request("/modes/brawl-ball")).headers.get("X-Brawler-Rendering"), "live")
  assert.match(await (await request("/modes/brawl-ball")).text(), /2026-10-05T12:00:00.000Z/)
  // Scope pages must keep refreshing even when an unrelated inventory scan is
  // unavailable; they need only index/catalog and their two selected scopes.
  inventoryOffline = true; now += 301_000
  const beforeRequests = requestedPaths.length
  await request("/modes/brawl-ball"); await drain()
  assert.equal((await request("/modes/brawl-ball")).headers.get("X-Brawler-Rendering"), "live")
  assert(!requestedPaths.slice(beforeRequests).includes("/meta/categories"))
  assert(requestedPaths.length - beforeRequests <= 4, "A detail refresh must not scan unrelated scopes")
  inventoryOffline = false
  for (const path of ["/modes", "/maps", index.maps[0].path]) assert.equal((await request(path)).status, 200)
  const mapsHubHtml = await (await request("/maps")).text()
  assert.match(mapsHubHtml, /aria-label="モードフィルター"/)
  assert.match(mapsHubHtml, /https:\/\/cdn\.brawlify\.com\/maps\/regular\/\d+\.png/)
  await drain()
  const sitemap = await (await request("/sitemap.xml")).text()
  for (const entry of entries) assert(sitemap.includes(entry.path), `Missing sitemap entry ${entry.path}`)
  await drain()
  // Visit/refresh the hub until the complete bounded inventory is published.
  for (let attempt = 0; attempt < 40; attempt++) {
    const before = fetchCount
    const html = await (await request("/maps")).text()
    await drain()
    assert(fetchCount - before <= 24, "Inventory refresh must stay bounded per visit")
    if (html.includes('href="/maps/future-arena"')) break
    now += 301_000; await drain()
  }
  assert.match(await (await request("/maps")).text(), /href="\/maps\/future-arena"/)
  const mapsWithFuture = await (await request("/maps")).text()
  assert.doesNotMatch(mapsWithFuture, /href="\/maps\/low-sample-arena"/, "Low-sample map must be excluded from /maps directory")
  await request("/sitemap.xml"); await drain()
  assert.doesNotMatch(await (await request("/sitemap.xml")).text(), /<loc>[^<]*\/maps\/low-sample-arena<\/loc>/, "Low-sample map must be excluded from sitemap.xml")
  const lowSampleRes = await request("/maps/low-sample-arena")
  assert.equal(lowSampleRes.status, 200)
  assert.match(await lowSampleRes.text(), /name="robots" content="noindex, follow"/, "Low-sample map must emit noindex, follow")
  sufficient = false
  now += 301_000
  for (let attempt = 0; attempt < 40; attempt++) {
    await request("/maps"); await drain()
    if (!(await (await request("/maps")).text()).includes('href="/maps/future-arena"')) break
    now += 301_000
  }
  await request("/sitemap.xml"); await drain()
  const currentSitemap = await (await request("/sitemap.xml")).text()
  const currentMaps = await (await request("/maps")).text()
  assert.doesNotMatch(currentSitemap, /<loc>[^<]*\/maps\/future-arena<\/loc>/)
  assert.doesNotMatch(currentMaps, /href="\/maps\/future-arena"/)
  const future = await request("/maps/future-arena")
  assert.equal(future.status, 200)
  assert.match(await future.text(), /name="robots" content="noindex, follow"/)
  // Cold uncached map page must survive 2 consecutive transient 503s via retry
  // and fall back to stale cached map categories when /meta/categories is offline.
  cache.delete("https://example.com/en/maps/low-sample-arena")
  transientFailures = 2
  const recoveredEnLowSample = await request("/en/maps/low-sample-arena")
  assert.equal(recoveredEnLowSample.status, 200, "Uncached map page must survive 2 consecutive transient 503s")
  assert.equal(transientFailures, 0)
  now += 60_000
  inventoryOffline = true
  cache.delete("https://example.com/en/maps/low-sample-arena")
  const staleCatRes = await request("/en/maps/low-sample-arena")
  assert.equal(staleCatRes.status, 200, "Uncached map page must reuse stale map categories cache when /meta/categories transiently fails")
  inventoryOffline = false
  // Brawler detail pages must only link to eligible map pages (not low-sample noindex maps).
  const eligibleMapSet = new Set(index.maps.map(entry => entry.path))
  for (const sampleSlug of ["shelly", "colt", "amber"]) {
    const brawlerHtml = await (await request(`/brawlers/${sampleSlug}`)).text()
    const mapLinks = [...brawlerHtml.matchAll(/href="(\/maps\/[a-z0-9-]+)"/g)].map(m => m[1])
    for (const href of mapLinks) {
      assert(eligibleMapSet.has(href), `Brawler page /brawlers/${sampleSlug} linked to ineligible map ${href}`)
    }
  }
  const missingMap = await request("/maps/missing-map")
  assert.equal(missingMap.status, 404)
  assert.match(missingMap.headers.get("X-Robots-Tag"), /noindex/)
  const missingHtml = await missingMap.text()
  assert.equal((missingHtml.match(/<title>/g) || []).length, 1, "404 must emit exactly one <title>")
  assert.equal((missingHtml.match(/name="robots"/g) || []).length, 1, "404 must emit exactly one robots meta")
  assert.match(missingHtml, /name="robots" content="noindex, follow"/)
  assert.equal((await request("/modes/not-a-mode")).status, 404)
  assert.equal((await request("/modes/brawl-ball/")).status, 308)
  assert.equal(await (await request("/modes/brawl-ball", "HEAD")).text(), "")
  assert.equal((await request("/modes/brawl-ball", "POST")).status, 405)
  now += 301_000; offline = true
  assert.equal((await request("/modes/brawl-ball")).status, 200)
  await drain()
  console.log(`PASS: ${index.modes.length} modes / ${index.maps.length} maps; canonical URLs, cohort separation, real HTML, structured lists, sample gates, sitemap, cold/stale speed, live updates, new-map URLs, 404/HEAD/308/405`)
} finally {
  held = null; await drain()
  globalThis.fetch = original.fetch; globalThis.caches = original.caches; Date.now = original.now
}
process.exit(0)
