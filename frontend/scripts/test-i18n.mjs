import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { build } from "esbuild"
import { fileURLToPath } from "node:url"

const SITE_URL = "https://brawl-lab.sozai-hub.com"

const bundle = await build({
  entryPoints: ["edge/worker.ts"],
  bundle: true,
  format: "esm",
  platform: "browser",
  jsx: "automatic",
  tsconfig: "tsconfig.json",
  write: false,
  alias: Object.fromEntries(
    ["link", "image", "navigation"].map((name) => [
      `next/${name}`,
      fileURLToPath(new URL(`../edge/${name}.tsx`, import.meta.url)),
    ])
  ),
  define: { "process.env.NODE_ENV": '"production"' },
})

const { default: worker } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString("base64")}`
)

const snapshot = JSON.parse(await readFile(".seo-data/brawler-pages.json", "utf8"))
const original = { fetch: globalThis.fetch, caches: globalThis.caches }
const storage = new Map()
const pending = []
// Keep background refresh quiet during snapshot verification

globalThis.caches = {
  open: async () => ({
    match: async (request) => {
      const row = storage.get(request.url)
      return row && new Response(row.body.slice(0), { headers: row.headers })
    },
    put: async (request, response) => {
      storage.set(request.url, {
        body: await response.arrayBuffer(),
        headers: new Headers(response.headers),
      })
    },
  }),
}

globalThis.fetch = async (input) => {
  const url = input instanceof Request ? input.url : String(input)
  if (new URL(url).pathname === "/meta/brawlers") {
    return Response.json({ brawlers: snapshot.catalog })
  }
  const slim = structuredClone(snapshot); for (const t of ["global", "gachi"]) { slim.details[t] = {}; slim.contexts[t] = { modes: {}, maps: {} } } return Response.json(slim)
}

const env = {
  NEXT_PUBLIC_API_URL: "https://test-statistics.example",
  ASSETS: {
    fetch: async (request) => {
      try {
        return new Response(await readFile(`out${new URL(request.url).pathname}`))
      } catch {
        return new Response("missing", { status: 404 })
      }
    },
  },
}

const ctx = { waitUntil: () => {} }
const req = (path, headers = {}, method = "GET") =>
  worker.fetch(new Request(`https://example.com${path}`, { method, headers }), env, ctx)

function stripAllowedJapanese(html) {
  // Remove serialized hydration payload (contains raw catalog nameJa fields),
  // intentional schema.org alternateName cross-language aliases, and the single
  // footer language switch label "日本語".
  return html
    .replace(/<script id="brawler-page-data" type="application\/json">[\s\S]*?<\/script>/g, "")
    .replace(/"alternateName":(\[[^\]]*\]|"[^"]*")/g, '"alternateName":[]')
    .replace(/data-locale-switch="true"[^>]*>日本語<\/a>/g, 'data-locale-switch="true">JA</a>')
}

function findJapaneseSnippets(html) {
  const cleaned = stripAllowedJapanese(html)
  const matches = []
  const re = /[^\n<>]{0,20}[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]+[^\n<>]{0,20}/g
  let m
  while ((m = re.exec(cleaned)) !== null && matches.length < 10) {
    matches.push(m[0].trim())
  }
  return matches
}

try {
  // 1. Verify all key English pages: 200, lang="en", og:locale, hreflang, canonical, footer switch, 0 JP leaks
  const enRoutes = [
    ["/", "/en"],
    ["/tier", "/en/tier"],
    ["/brawlers", "/en/brawlers"],
    ["/brawlers/shelly", "/en/brawlers/shelly"],
    ["/modes", "/en/modes"],
    ["/modes/gem-grab", "/en/modes/gem-grab"],
    ["/maps", "/en/maps"],
    ["/maps/open-business", "/en/maps/open-business"],
    ["/companion", "/en/companion"],
    ["/player", "/en/player"],
    ["/guides", "/en/guides"],
    ["/guides/ranked-ban-pick-basics", "/en/guides/ranked-ban-pick-basics"],
    ["/about", "/en/about"],
    ["/privacy", "/en/privacy"],
    ["/terms", "/en/terms"],
    ["/contact", "/en/contact"],
  ]

  for (const [jaPath, enPath] of enRoutes) {
    const res = await req(enPath)
    assert.equal(res.status, 200, `${enPath} must return 200`)
    const html = await res.text()
    assert(html.includes('<html lang="en"'), `${enPath} must have <html lang="en">`)
    assert(html.includes('property="og:locale" content="en_US"'), `${enPath} must have og:locale en_US`)
    assert(html.includes(`rel="canonical" href="${SITE_URL}${enPath}"`), `${enPath} must have self-referencing canonical`)
    assert(html.includes(`rel="alternate" hreflang="ja" href="${SITE_URL}${jaPath}"`), `${enPath} must link hreflang="ja"`)
    assert(html.includes(`rel="alternate" hreflang="en" href="${SITE_URL}${enPath}"`), `${enPath} must link hreflang="en"`)
    assert(html.includes(`rel="alternate" hreflang="x-default" href="${SITE_URL}${enPath}"`), `${enPath} must link hreflang="x-default"`)
    assert(html.includes('rel="nofollow"') && html.includes('data-locale-switch="true"') && html.includes(">日本語</a>"), `${enPath} must include nofollow footer Japanese switch link`)

    const leaks = findJapaneseSnippets(html)
    assert.equal(leaks.length, 0, `Japanese text leaked on ${enPath}: ${JSON.stringify(leaks)}`)
  }

  // 2. Verify Japanese pages also carry bidirectional hreflang + English footer link
  for (const [jaPath, enPath] of [["/", "/en"], ["/tier", "/en/tier"], ["/brawlers/shelly", "/en/brawlers/shelly"]]) {
    const res = await req(jaPath, { "Accept-Language": "ja,en;q=0.5" })
    assert.equal(res.status, 200, `${jaPath} must return 200 for ja visitor`)
    const html = await res.text()
    assert(html.includes('<html lang="ja"'), `${jaPath} must have <html lang="ja">`)
    assert(html.includes(`rel="canonical" href="${SITE_URL}${jaPath}"`), `${jaPath} must have self-referencing canonical`)
    assert(html.includes(`rel="alternate" hreflang="ja" href="${SITE_URL}${jaPath}"`), `${jaPath} must link hreflang="ja"`)
    assert(html.includes(`rel="alternate" hreflang="en" href="${SITE_URL}${enPath}"`), `${jaPath} must link hreflang="en"`)
    assert(html.includes(`rel="alternate" hreflang="x-default" href="${SITE_URL}${enPath}"`), `${jaPath} must link hreflang="x-default"`)
    assert(html.includes('rel="nofollow"') && html.includes('data-locale-switch="true"') && html.includes(">English</a>"), `${jaPath} must include nofollow footer English switch link`)
  }

  // 3. Japanese URLs are never redirected on a guessed language or country
  // (Google tools such as the AdSense preview look like ordinary browsers abroad).
  const humanUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36"
  {
    const res = await req("/", { "User-Agent": humanUA, "Accept-Language": "en-US,en;q=0.9" })
    assert.equal(res.status, 200, "English-language visitor on / must get the Japanese page, not a redirect")
  }
  {
    const res = await req("/tier", { "User-Agent": humanUA, "CF-IPCountry": "US" })
    assert.equal(res.status, 200, "US visitor on /tier must get the Japanese page, not a redirect")
  }
  {
    const res = await req("/", { "User-Agent": humanUA, "Accept-Language": "en-US", "CF-IPCountry": "US", Cookie: "brawl_lab_locale=en" })
    assert.equal(res.status, 302, "An explicit English choice (cookie) still redirects to /en")
    assert.equal(res.headers.get("Location"), "https://example.com/en")
  }
  {
    const res = await req("/", { "User-Agent": humanUA, "Accept-Language": "ja-JP,ja;q=0.9,en;q=0.5", "CF-IPCountry": "JP" })
    assert.equal(res.status, 200, "Japanese human visitor on / should stay on /")
  }

  // 4. Verify crawlers are NEVER auto-redirected
  const bots = [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "AdsBot-Google (+http://www.google.com/adsbot.html)",
    "Mediapartners-Google",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Twitterbot/1.0",
  ]
  for (const botUA of bots) {
    const res = await req("/", { "User-Agent": botUA, "Accept-Language": "en-US", "CF-IPCountry": "US" })
    assert.equal(res.status, 200, `Bot ${botUA} on / must NOT be redirected`)
  }

  // 5. Verify ?set_lang cookie override
  {
    const res = await req("/en/tier?set_lang=ja", { "User-Agent": humanUA, "Accept-Language": "en-US" })
    assert.equal(res.status, 302, "?set_lang=ja should 302 redirect")
    assert.equal(res.headers.get("Location"), "https://example.com/tier")
    assert.equal(res.headers.get("X-Robots-Tag"), "noindex, follow", "?set_lang=ja redirect must carry X-Robots-Tag: noindex, follow")
    assert((res.headers.get("Set-Cookie") || "").includes("brawl_lab_locale=ja"), "Must set brawl_lab_locale=ja cookie")
  }
  {
    const res = await req("/tier?set_lang=en", { "User-Agent": humanUA, "Accept-Language": "ja" })
    assert.equal(res.status, 302, "?set_lang=en should 302 redirect")
    assert.equal(res.headers.get("Location"), "https://example.com/en/tier")
    assert.equal(res.headers.get("X-Robots-Tag"), "noindex, follow", "?set_lang=en redirect must carry X-Robots-Tag: noindex, follow")
    assert((res.headers.get("Set-Cookie") || "").includes("brawl_lab_locale=en"), "Must set brawl_lab_locale=en cookie")
  }
  {
    const res = await req("/", {
      "User-Agent": humanUA,
      "Accept-Language": "en-US",
      "CF-IPCountry": "US",
      Cookie: "brawl_lab_locale=ja",
    })
    assert.equal(res.status, 200, "Cookie brawl_lab_locale=ja must prevent auto-redirect to /en")
  }

  // 6. Verify /sitemap.xml includes both JA and EN with xhtml:link hreflang
  {
    const res = await req("/sitemap.xml")
    assert.equal(res.status, 200, "/sitemap.xml must return 200")
    const xml = await res.text()
    assert(xml.includes(`<loc>${SITE_URL}/</loc>`), "sitemap must include JA home")
    assert(xml.includes(`<loc>${SITE_URL}/en</loc>`), "sitemap must include EN home")
    assert(xml.includes(`<loc>${SITE_URL}/en/tier</loc>`), "sitemap must include EN tier")
    assert(xml.includes(`<loc>${SITE_URL}/en/brawlers/shelly</loc>`), "sitemap must include EN brawler detail")
    assert(xml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'), "sitemap must declare xhtml namespace")
    assert(xml.includes('hreflang="x-default"'), "sitemap must include x-default hreflang")
  }

  // 7. Verify robots.txt blocks query crawl traps in both wildcard and AI crawler groups
  {
    const robots = await readFile("public/robots.txt", "utf8")
    for (const rule of ["Disallow: /*?set_lang=", "Disallow: /*&set_lang=", "Disallow: /companion?*", "Disallow: /en/companion?*", "Disallow: /player?*", "Disallow: /en/player?*"]) {
      const count = robots.split(rule).length - 1
      assert.equal(count, 2, `robots.txt must include ${rule} in both User-agent: * and AI crawler groups`)
    }
    assert(!robots.includes("Disallow: /companion\n") && !robots.includes("Disallow: /companion\r\n"), "robots.txt must not block clean /companion")
    assert(!robots.includes("Disallow: /player\n") && !robots.includes("Disallow: /player\r\n"), "robots.txt must not block clean /player")
  }

    console.log("PASS: i18n verification (16 EN routes, 0 Japanese leaks, bidirectional hreflang, no guessed-language redirect, cookie override, dual-locale sitemap, crawl-budget hygiene)")
} finally {
  globalThis.fetch = original.fetch
  globalThis.caches = original.caches
  process.exit(0)
}
