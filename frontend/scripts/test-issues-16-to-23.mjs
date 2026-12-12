import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { build } from "esbuild"
import { fileURLToPath } from "node:url"

async function importTs(entryPoint) {
  const out = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "esm",
    platform: "neutral",
    write: false,
    tsconfig: "tsconfig.json",
  })
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].contents).toString("base64")}`)
}

// --- Issue #16: src/lib/* ---
const maps = await importTs("src/lib/maps.ts")
assert.deepEqual(maps.applyMapCatalog(null), { accepted: 0, changed: false })
assert.deepEqual(maps.applyMapCatalog({ maps: {} }), { accepted: 0, changed: false })
const validMap = maps.applyMapCatalog({ maps: { "Crystal Arcade": 15000010 } })
assert.equal(validMap.accepted, 1)

const dates = await importTs("src/lib/dates.ts")
assert.equal(dates.normalizeDate(" 2026-12-03 04:00:00 "), "2026-12-03T04:00:00.000Z")
assert.equal(dates.normalizeDate("2026-12-03T04:00:00Z "), "2026-12-03T04:00:00.000Z")

const brawlers = await importTs("src/lib/brawlers.ts")
assert.equal(brawlers.getBrawlerRarity("constructor"), null)
assert.equal(brawlers.getBrawlerInfo("toString").imageUrl, "")
assert.equal(brawlers.getRankImage(Infinity), null)
assert.equal(brawlers.getRankImage(1.5)?.tier, "I")

const translations = await importTs("src/lib/translations.ts")
assert.equal(translations.translateMode("constructor"), "constructor")
assert.equal(translations.translateMap("toString"), "toString")
assert.equal(translations.getModeIconUrl("constructor", false), "")
assert.equal(translations.translateMode("trioShowdown"), "トリオ バトルロイヤル")

const matchup = await importTs("src/lib/matchup-preview.ts")
const globalUrl = new URL(matchup.characterDetailUrl("https://api.example.com/", "colt", "global", "all", "map", "Center Stage"))
assert.equal(globalUrl.pathname, "/meta/characters/colt")
assert.equal(globalUrl.searchParams.get("sub_type"), "map")
assert.equal(globalUrl.searchParams.get("id"), "Center Stage")
const sampleMatchups = { global: { colt: { kamo: [], tenteki: [] } }, gachi: {} }
assert.equal(matchup.initialMatchup(sampleMatchups, "colt", "global", "all", "map", "Center Stage"), undefined)
assert.equal(matchup.initialMatchup(sampleMatchups, "constructor", "global"), undefined)

const insights = await importTs("src/lib/page-insights.ts")
const pageCopy = await importTs("src/lib/page-copy.ts")
const faq = await importTs("src/lib/faq.ts")
const condPages = await importTs("src/lib/condition-pages.ts")
const gachiOnlySufficient = {
  entry: { kind: "maps", slug: "test-map", label: "テストマップ", path: "/maps/test-map", modeIds: ["brawlBall"], ids: { global: "Test Map", gachi: "Test Map" }, updatedAt: "2026-12-03T04:00:00.000Z" },
  related: [],
  cohorts: {
    global: {
      rows: [{ name: "colt", slug: "colt", nameJa: "コルト", imageUrl: "", score: 50, win_rate: 50, use_rate: 1, total_matches: 5, sample_sufficient: false }],
      updatedAt: "2026-12-03T04:00:00.000Z",
      windowDays: 60,
    },
    gachi: {
      rows: [{ name: "shelly", slug: "shelly", nameJa: "シェリー", imageUrl: "", score: 58, win_rate: 56.2, use_rate: 5, total_matches: 120, sample_sufficient: true }],
      updatedAt: "2026-12-03T04:00:00.000Z",
      windowDays: 60,
    },
  },
}
assert.equal(insights.conditionCohort(gachiOnlySufficient), "gachi")
assert.ok(insights.conditionSummary(gachiOnlySufficient)?.text.includes("シェリー"))
assert.ok(pageCopy.conditionPageCopy(gachiOnlySufficient, Date.parse("2026-12-03T05:00:00Z")).description.includes("シェリー"))
assert.ok(faq.conditionFaq(gachiOnlySufficient).some(item => item.answer.includes("シェリー")))
assert.equal(condPages.defaultConditionCohort(gachiOnlySufficient), "gachi")

const publicCache = await importTs("src/lib/public-stats-cache.ts")
assert.equal(publicCache.getCachedPublicStats("/api/meta/tier-list?type=global"), undefined)

// --- Issue #22: sanitizePagePath & /api/contact rate limit / redirect safety ---
const contact = await importTs("src/lib/contact.ts")
assert.equal(contact.sanitizePagePath("/\\evil.example/path"), "")
assert.equal(contact.sanitizePagePath("//evil.example/path"), "")
assert.equal(contact.sanitizePagePath("/tier?tab=1"), "/tier?tab=1")

const contactApi = await importTs("edge/contact-api.ts")
const cacheStore = new Map()
const originalCaches = globalThis.caches
const originalFetch = globalThis.fetch
globalThis.caches = {
  async open() {
    return {
      async match(req) {
        const val = cacheStore.get(req.url)
        return val ? val.clone() : undefined
      },
      async put(req, res) {
        cacheStore.set(req.url, res.clone())
      },
    }
  },
}
try {
  // 1) 307 redirect must be rejected (never forward POST body with secret)
  let postCount = 0
  globalThis.fetch = async (url, init) => {
    postCount += 1
    assert.equal(init.redirect, "manual")
    return new Response(null, { status: 307, headers: { Location: "https://evil.example/steal" } })
  }
  const req307 = new Request("https://brawl-lab.sozai-hub.com/api/contact", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://brawl-lab.sozai-hub.com",
      "CF-Connecting-IP": "198.51.100.10",
    },
    body: JSON.stringify({ category: "bug", subject: "test", message: "hello world test" }),
  })
  const res307 = await contactApi.handleContactRequest(req307, {
    CONTACT_WEBHOOK_URL: "https://script.google.com/macros/s/test/exec",
    CONTACT_WEBHOOK_SECRET: "top-secret",
  })
  assert.equal(res307.status, 502)
  assert.equal(postCount, 1)

  // 2) GAS 302 -> script.googleusercontent.com followed via GET without body
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init.method, hasBody: Boolean(init.body) })
    if (calls.length === 1) {
      return new Response(null, { status: 302, headers: { Location: "https://script.googleusercontent.com/macros/echo?user_content_key=1" } })
    }
    return Response.json({ ok: true, id: "BL-1234" })
  }
  const req302 = new Request("https://brawl-analytics.pages.dev/api/contact", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://brawl-analytics.pages.dev",
      "CF-Connecting-IP": "198.51.100.11",
    },
    body: JSON.stringify({ category: "feature", subject: "gas test", message: "hello gas redirect" }),
  })
  const res302 = await contactApi.handleContactRequest(req302, {
    CONTACT_WEBHOOK_URL: "https://script.google.com/macros/s/test/exec",
    CONTACT_WEBHOOK_SECRET: "top-secret",
  })
  assert.equal(res302.status, 200)
  assert.equal(calls.length, 2)
  assert.equal(calls[1].method, "GET")
  assert.equal(calls[1].hasBody, false)

  // 3) Parallel burst across two origins shares one SITE_URL bucket and cannot exceed 5
  globalThis.fetch = async () => Response.json({ ok: true, id: "BL-9999" })
  const burst = await Promise.all(
    Array.from({ length: 8 }, (_, idx) => {
      const host = idx % 2 === 0 ? "https://brawl-lab.sozai-hub.com" : "https://preview.brawl-analytics.pages.dev"
      return contactApi.handleContactRequest(
        new Request(`${host}/api/contact`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: host,
            "CF-Connecting-IP": "198.51.100.77",
          },
          body: JSON.stringify({ category: "other", subject: "burst", message: "parallel burst message" }),
        }),
        {
          CONTACT_WEBHOOK_URL: "https://script.google.com/macros/s/test/exec",
          CONTACT_WEBHOOK_SECRET: "top-secret",
        },
      )
    }),
  )
  assert.equal(burst.filter(r => r.status === 200).length, 5)
  assert.equal(burst.filter(r => r.status === 429).length, 3)
} finally {
  globalThis.caches = originalCaches
  globalThis.fetch = originalFetch
}

// --- Issue #20 & #23: routes, headers, UI components, package.json ---
const buildScript = await readFile("scripts/build-live-brawler-pages.mjs", "utf8")
assert.match(buildScript, /include:\s*\["\/\*"\]/)
const headersFile = await readFile("public/_headers", "utf8")
assert.match(headersFile, /X-Content-Type-Options: nosniff/)
assert.match(headersFile, /https:\/\/brawl-analytics\.pages\.dev\/\*/)
assert.match(headersFile, /X-Robots-Tag: noindex/)
const tabsSrc = await readFile("src/components/ui/tabs.tsx", "utf8")
assert.match(tabsSrc, /orientation=\{orientation\}/)
for (const uiFile of ["badge.tsx", "button.tsx", "input.tsx", "accordion.tsx", "navigation-menu.tsx"]) {
  const src = await readFile(`src/components/ui/${uiFile}`, "utf8")
  assert.match(src, /^"use client"/)
}
const pkg = JSON.parse(await readFile("package.json", "utf8"))
assert.equal(pkg.dependencies.shadcn, undefined)
assert.equal(pkg.dependencies["tw-animate-css"], undefined)
assert.ok(pkg.devDependencies.shadcn)
assert.ok(pkg.devDependencies["tw-animate-css"])

// --- Issues #24, #25-2, #27-2, #28-4/8a: Worker 404, adsbygoogle gating, query noindex, .pages.dev, /terms, sitemap ---
const workerBuild = await build({
  entryPoints: ["edge/worker.ts"],
  bundle: true,
  format: "esm",
  platform: "browser",
  jsx: "automatic",
  tsconfig: "tsconfig.json",
  write: false,
  alias: Object.fromEntries(["link", "image", "navigation"].map(name => [
    `next/${name}`,
    fileURLToPath(new URL(`../edge/${name}.tsx`, import.meta.url)),
  ])),
  define: { "process.env.NODE_ENV": '"production"' },
})
const { default: worker } = await import(
  `data:text/javascript;base64,${Buffer.from(workerBuild.outputFiles[0].contents).toString("base64")}`
)
const snapshot = JSON.parse(await readFile(".seo-data/brawler-pages.json", "utf8"))
const workerCache = new Map()
const workerPending = []
const workerCtx = { waitUntil: p => workerPending.push(p) }
const workerEnv = {
  NEXT_PUBLIC_API_URL: "https://test-statistics.example",
  ASSETS: { fetch: async () => new Response("not found", { status: 404 }) },
}
let detailStatus = 200
let detailSufficient = true
globalThis.caches = {
  async open() {
    return {
      async match(req) { return workerCache.get(req.url)?.clone() },
      async put(req, res) { workerCache.set(req.url, res.clone()) },
    }
  },
}
globalThis.fetch = async input => {
  const url = new URL(input)
  if (url.pathname === "/meta/brawlers") return Response.json({ brawlers: snapshot.catalog })
  if (url.pathname === "/meta/categories") return Response.json({ modes: ["brawlBall"], maps: ["Center Stage"], mode_to_maps: { brawlBall: ["Center Stage"] } })
  if (url.pathname === "/meta/tier-list") return Response.json({ tiers: { A: [] }, characters: {}, updated_at: "2026-12-08T00:00:00Z", metrics: { analyzed_matches: 0 } })
  if (url.pathname.startsWith("/meta/brawler-pages/")) {
    if (detailStatus === 404) return new Response("not found", { status: 404 })
    const data = structuredClone(snapshot)
    for (const c of ["global", "gachi"]) {
      data.overview[c].characters.amber.sample_sufficient = detailSufficient
      data.details[c] = { amber: data.details[c].amber }
      data.contexts[c] = { modes: {}, maps: {} }
    }
    return Response.json(data)
  }
  const data = structuredClone(snapshot)
  for (const c of ["global", "gachi"]) {
    data.overview[c].characters.amber.sample_sufficient = detailSufficient
    data.details[c] = {}
    data.contexts[c] = { modes: {}, maps: {} }
  }
  return Response.json(data)
}
try {
  // 1. Generic 404 unified without adsbygoogle.js or root canonical/og:url
  for (const missingPath of ["/nonexistent-page", "/404.html"]) {
    const res404 = await worker.fetch(new Request(`https://brawl-lab.sozai-hub.com${missingPath}`), workerEnv, workerCtx)
    assert.equal(res404.status, 404)
    assert.equal(res404.headers.get("X-Robots-Tag"), "noindex, follow")
    const html404 = await res404.text()
    assert.doesNotMatch(html404, /adsbygoogle\.js/)
    assert.doesNotMatch(html404, /rel="canonical"|property="og:url"/)
    assert.match(html404, /name="robots" content="noindex, follow"/)
  }

  // 2. Legacy 301 redirects handled directly in Worker
  for (const [from, to] of [["/tier-list", "/tier"], ["/dashboard", "/"], ["/ai-coach", "/companion"], ["/guide.html", "/"], ["/player/2PP", "/player?tag=2PP"], ["/dashboard?tag=2LRQGL8CJQ", "/player?tag=2LRQGL8CJQ"], ["/dashboard/?tag=%232LRQGL8CJQ", "/player?tag=%232LRQGL8CJQ"], ["/en/dashboard?tag=2PP", "/en/player?tag=2PP"], ["/dashboard?tag=", "/?tag="]]) {
    const r = await worker.fetch(new Request(`https://brawl-lab.sozai-hub.com${from}`), workerEnv, workerCtx)
    assert.equal(r.status, 301)
    assert.equal(r.headers.get("Location"), `https://brawl-lab.sozai-hub.com${to}`)
  }

  // 3. adsbygoogle.js gating (meta kept, script omitted on non-ad & noindex routes)
  for (const path of ["/player", "/companion", "/contact", "/privacy", "/terms"]) {
    const res = await worker.fetch(new Request(`https://brawl-lab.sozai-hub.com${path}`), workerEnv, workerCtx)
    assert.equal(res.status, 200)
    const html = await res.text()
    assert.match(html, /name="google-adsense-account"/)
    assert.doesNotMatch(html, /adsbygoogle\.js/, `${path} must not emit adsbygoogle.js`)
  }
  for (const path of ["/", "/tier", "/guides", "/about"]) {
    const res = await worker.fetch(new Request(`https://brawl-lab.sozai-hub.com${path}`), workerEnv, workerCtx)
    assert.equal(res.status, 200)
    assert.match(await res.text(), /adsbygoogle\.js/, `${path} should emit adsbygoogle.js`)
  }
  detailSufficient = false
  const noindexDetail = await worker.fetch(new Request("https://brawl-lab.sozai-hub.com/brawlers/amber"), workerEnv, workerCtx)
  assert.equal(noindexDetail.status, 200)
  const noindexHtml = await noindexDetail.text()
  assert.match(noindexHtml, /name="robots" content="noindex, follow"/)
  assert.doesNotMatch(noindexHtml, /adsbygoogle\.js/, "noindex brawler detail must not emit adsbygoogle.js")
  workerCache.clear()
  detailSufficient = true

  // 4. Upstream 404 on /meta/brawler-pages/{name} returns 404 (not 503)
  detailStatus = 404
  const upstream404 = await worker.fetch(new Request("https://brawl-lab.sozai-hub.com/brawlers/amber"), workerEnv, workerCtx)
  assert.equal(upstream404.status, 404)
  detailStatus = 200

  // 5. Query parameters add X-Robots-Tag: noindex, follow without poisoning cache
  for (const qPath of ["/player?tag=2PP", "/tier?type=gachi", "/companion?mode=brawlBall", "/guides?ref=x"]) {
    const qRes = await worker.fetch(new Request(`https://brawl-lab.sozai-hub.com${qPath}`), workerEnv, workerCtx)
    assert.equal(qRes.status, 200)
    assert.equal(qRes.headers.get("X-Robots-Tag"), "noindex, follow", `${qPath} must return X-Robots-Tag: noindex, follow`)
  }
  const cleanTier = await worker.fetch(new Request("https://brawl-lab.sozai-hub.com/tier"), workerEnv, workerCtx)
  assert.equal(cleanTier.headers.get("X-Robots-Tag"), null, "clean /tier must not inherit query X-Robots-Tag from cache")

  // 6. .pages.dev apex 301 redirect & preview noindex
  const apexGet = await worker.fetch(new Request("https://brawl-analytics.pages.dev/tier?type=gachi"), workerEnv, workerCtx)
  assert.equal(apexGet.status, 301)
  assert.equal(apexGet.headers.get("Location"), "https://brawl-lab.sozai-hub.com/tier?type=gachi")
  assert.equal(apexGet.headers.get("X-Robots-Tag"), "noindex")
  const previewGet = await worker.fetch(new Request("https://preview-123.brawl-analytics.pages.dev/terms"), workerEnv, workerCtx)
  assert.equal(previewGet.status, 200)
  assert.equal(previewGet.headers.get("X-Robots-Tag"), "noindex, nofollow")

  // 7. Sitemap includes /terms and excludes /contact and /privacy
  const sitemapXml = await (await worker.fetch(new Request("https://brawl-lab.sozai-hub.com/sitemap.xml"), workerEnv, workerCtx)).text()
  assert.match(sitemapXml, /<loc>https:\/\/brawl-lab\.sozai-hub\.com\/terms<\/loc>/)
  assert.doesNotMatch(sitemapXml, /<loc>https:\/\/brawl-lab\.sozai-hub\.com\/(?:contact|privacy)<\/loc>/)
} finally {
  await Promise.all(workerPending)
  globalThis.caches = originalCaches
  globalThis.fetch = originalFetch
}

console.log("PASS: Issues #16-#23 and runtime AdSense/SEO regression suite verified")
process.exit(0)
