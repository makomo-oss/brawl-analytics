export type Locale = "ja" | "en"

export const DEFAULT_LOCALE: Locale = "ja"
export const SUPPORTED_LOCALES: readonly Locale[] = ["ja", "en"]
export const LOCALE_COOKIE = "brawl_lab_locale"
export const SET_LANG_PARAM = "set_lang"

export function isLocale(value: unknown): value is Locale {
  return value === "ja" || value === "en"
}

export function localeFromPath(path: string): Locale {
  if (!path) return "ja"
  const pathname = path.split("?")[0]?.split("#")[0] || "/"
  return pathname === "/en" || pathname.startsWith("/en/") ? "en" : "ja"
}

export function stripLocalePrefix(path: string): string {
  if (!path) return "/"
  const match = path.match(/^([^?#]*)([?#].*)?$/)
  const pathname = match?.[1] || "/"
  const suffix = match?.[2] || ""
  if (pathname === "/en" || pathname === "/en/") return `/${suffix}`
  if (pathname.startsWith("/en/")) {
    const stripped = pathname.slice(3)
    return `${stripped || "/"}${suffix}`
  }
  return path
}

const NON_LOCALIZED_PREFIXES = [
  "/api/",
  "/data/",
  "/images/",
  "/_next/",
  "/__rendered-pages/",
  "/__brawler-snapshots/",
  "/__condition-snapshots/",
  "/__overview-snapshots/",
  "/__companion-snapshots/",
]

const NON_LOCALIZED_EXACT = new Set([
  "/sitemap.xml",
  "/robots.txt",
  "/ads.txt",
  "/llms.txt",
  "/llms-full.txt",
  "/manifest.json",
  "/favicon.ico",
  "/favicon.png",
  "/favicon.svg",
  "/icon.png",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable.png",
  "/apple-icon.png",
  "/apple-touch-icon.png",
])

export function localizePath(path: string, locale: Locale): string {
  if (!path) return locale === "en" ? "/en" : "/"
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(path)) return path
  const match = path.match(/^([^?#]*)([?#].*)?$/)
  const rawPathname = match?.[1] || "/"
  const suffix = match?.[2] || ""
  if (!rawPathname.startsWith("/")) return path
  if (NON_LOCALIZED_EXACT.has(rawPathname) || NON_LOCALIZED_PREFIXES.some(prefix => rawPathname.startsWith(prefix))) {
    return path
  }
  const basePathname = stripLocalePrefix(rawPathname)
  const normalizedBase = basePathname === "/" ? "/" : basePathname.replace(/\/$/, "")
  if (locale === "ja") {
    return `${normalizedBase}${suffix}`
  }
  return `${normalizedBase === "/" ? "/en" : `/en${normalizedBase}`}${suffix}`
}

export function switchLocaleHref(currentPath: string, targetLocale: Locale): string {
  const base = stripLocalePrefix(currentPath)
  const [pathOnly, rest = ""] = base.split("?")
  const [queryPart = "", hashPart = ""] = rest.split("#")
  const params = new URLSearchParams(queryPart)
  params.set(SET_LANG_PARAM, targetLocale)
  const localized = localizePath(pathOnly || "/", targetLocale)
  const query = params.toString()
  const hash = hashPart ? `#${hashPart}` : ""
  return `${localized}${query ? `?${query}` : ""}${hash}`
}

const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|adsbot|google-inspectiontool|googleother|facebookexternalhit|facebot|twitterbot|discordbot|slackbot|linkedinbot|whatsapp|telegrambot|applebot|bingpreview|duckduckgo|yandex|baidu|ahrefs|semrush|mj12bot|dotbot|gptbot|claudebot|anthropic-ai|perplexitybot|oai-searchbot|bytespider|lighthouse|pagespeed|headlesschrome|ptst|uptime/i

export function isCrawlerUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false
  return BOT_UA_PATTERN.test(userAgent)
}

export function parseLocaleCookie(cookieHeader: string | null | undefined): Locale | null {
  if (!cookieHeader) return null
  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rawVal] = part.trim().split("=")
    if (rawKey === LOCALE_COOKIE) {
      const val = rawVal.join("=").trim()
      if (isLocale(val)) return val
    }
  }
  return null
}

/**
 * Determine preferred locale from Accept-Language and Cloudflare country header.
 * Returns "ja" for Japanese browsers or Japan IP fallback; "en" for non-Japanese visitors.
 */
export function detectPreferredLocale(
  acceptLanguage: string | null | undefined,
  cfCountry: string | null | undefined,
): Locale {
  if (acceptLanguage && acceptLanguage.trim()) {
    const parsed = acceptLanguage
      .split(",")
      .map((entry, idx) => {
        const [tagPart, ...paramParts] = entry.trim().split(";")
        const tag = (tagPart || "").trim().toLowerCase()
        let q = 1
        for (const p of paramParts) {
          const m = p.trim().match(/^q=([0-9.]+)$/i)
          if (m) {
            const v = Number(m[1])
            if (Number.isFinite(v)) q = v
          }
        }
        return { tag, q, idx }
      })
      .filter(item => item.tag && item.tag !== "*" && item.q > 0)
      .sort((a, b) => b.q - a.q || a.idx - b.idx)

    if (parsed.length > 0) {
      const top = parsed[0].tag
      if (top === "ja" || top.startsWith("ja-")) return "ja"
      return "en"
    }
  }

  const country = (cfCountry || "").trim().toUpperCase()
  if (country === "JP") return "ja"
  if (country && country !== "XX" && country !== "T1") return "en"
  return "ja"
}
