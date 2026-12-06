import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { build } from "esbuild"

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
assert.match(buildScript, /"\/tier\/"/)
const headersFile = await readFile("public/_headers", "utf8")
assert.match(headersFile, /X-Content-Type-Options: nosniff/)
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

console.log("PASS: Issues #16-#23 regression suite verified")
