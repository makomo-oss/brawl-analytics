import { escapeSheetFormula, validateContactInput, type ContactSubmissionInput } from "@/lib/contact"
import type { Locale } from "@/lib/i18n"
import { SITE_URL } from "@/lib/seo"

export type ContactEnv = Env & {
  CONTACT_WEBHOOK_URL?: string
  CONTACT_WEBHOOK_SECRET?: string
}

const MAX_BODY_BYTES = 16 * 1024
const RATE_LIMIT_WINDOW_SECONDS = 600
const RATE_LIMIT_MAX_REQUESTS = 5
const ALLOWED_WEBHOOK_REDIRECT_HOSTS = new Set(["script.googleusercontent.com"])

// Serialize concurrent rate-limit checks for the same key within an isolate to prevent TOCTOU races.
const rateLimitQueues = new Map<string, Promise<unknown>>()
const isolateRateCounts = new Map<string, { bucket: number; count: number }>()

function inferLocale(request: Request, bodyLocale?: unknown): Locale {
  if (bodyLocale === "en") return "en"
  if (bodyLocale === "ja") return "ja"
  const headerLocale = request.headers.get("X-Brawl-Lab-Locale")
  if (headerLocale === "en") return "en"
  const referer = request.headers.get("Referer") || ""
  if (/\/en(\/|$|\?)/i.test(referer)) return "en"
  return "ja"
}

function msg(locale: Locale, ja: string, en: string): string {
  return locale === "en" ? en : ja
}

function json(body: Record<string, unknown>, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      ...extraHeaders,
    },
  })
}

const PAGES_HOST = "brawl-analytics.pages.dev"

function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1"
}

function isAllowedOrigin(request: Request, requestOrigin: string): boolean {
  const origin = request.headers.get("Origin")
  if (origin) {
    if (origin === requestOrigin || origin === SITE_URL) return true
    try {
      const parsed = new URL(origin)
      if (
        parsed.protocol === "https:" &&
        parsed.port === "" &&
        (parsed.hostname === PAGES_HOST || parsed.hostname.endsWith(`.${PAGES_HOST}`))
      ) {
        return true
      }
      const target = new URL(requestOrigin)
      if (
        parsed.protocol === "http:" &&
        isLocalHostname(parsed.hostname) &&
        isLocalHostname(target.hostname)
      ) {
        return true
      }
    } catch {
      return false
    }
    return false
  }
  const secFetchSite = request.headers.get("Sec-Fetch-Site")
  return secFetchSite === "same-origin"
}

async function readBoundedJson(
  request: Request,
  locale: Locale,
): Promise<{ ok: true; data: ContactSubmissionInput & { locale?: string } } | { ok: false; status: number; error: string }> {
  const contentType = request.headers.get("Content-Type") || ""
  if (!contentType.toLowerCase().includes("application/json")) {
    return { ok: false, status: 415, error: msg(locale, "JSON形式で送信してください。", "Please submit the form as JSON.") }
  }
  if (!request.body) {
    return { ok: false, status: 400, error: msg(locale, "送信データが空です。", "Submission payload is empty.") }
  }
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let text = ""
  let bytes = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_BODY_BYTES) {
        return { ok: false, status: 413, error: msg(locale, "送信データが大きすぎます。", "Submission payload is too large.") }
      }
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
  } finally {
    await reader.cancel().catch(() => {})
  }
  try {
    const parsed: unknown = JSON.parse(text)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: msg(locale, "送信データの形式が正しくありません。", "Invalid submission format.") }
    }
    return { ok: true, data: parsed as ContactSubmissionInput & { locale?: string } }
  } catch {
    return { ok: false, status: 400, error: msg(locale, "送信データの解析に失敗しました。", "Failed to parse submission payload.") }
  }
}

async function checkRateLimit(request: Request): Promise<{ allowed: boolean; retryAfter: number }> {
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() || "unknown"
  const windowBucket = Math.floor(Date.now() / (RATE_LIMIT_WINDOW_SECONDS * 1000))
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`contact:${windowBucket}:${ip}`))
  const keyHash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")
  const bucketKey = `${windowBucket}:${keyHash}`
  const cacheKey = new Request(`${SITE_URL}/__contact-rl/${windowBucket}/${keyHash}`)

  const runCheck = async (): Promise<{ allowed: boolean; retryAfter: number }> => {
    const cache = await caches.open("contact-rate-limit")
    const existing = await cache.match(cacheKey)
    let count = 0
    if (existing) {
      const parsed = Number(await existing.text())
      if (Number.isFinite(parsed) && parsed > 0) count = parsed
    }
    const local = isolateRateCounts.get(bucketKey)
    if (local && local.bucket === windowBucket && local.count > count) {
      count = local.count
    }

    const nextWindowStart = (windowBucket + 1) * RATE_LIMIT_WINDOW_SECONDS
    const retryAfter = Math.max(1, nextWindowStart - Math.floor(Date.now() / 1000))
    if (count >= RATE_LIMIT_MAX_REQUESTS) {
      return { allowed: false, retryAfter }
    }

    const nextCount = count + 1
    isolateRateCounts.set(bucketKey, { bucket: windowBucket, count: nextCount })
    if (isolateRateCounts.size > 512) {
      for (const [k, entry] of isolateRateCounts) {
        if (entry.bucket !== windowBucket || isolateRateCounts.size > 512) {
          isolateRateCounts.delete(k)
        }
      }
    }

    await cache
      .put(
        cacheKey,
        new Response(String(nextCount), {
          headers: { "Cache-Control": `public, max-age=${RATE_LIMIT_WINDOW_SECONDS}` },
        }),
      )
      .catch((err: unknown) => console.error("Contact rate-limit write failed", String(err)))

    return { allowed: true, retryAfter: 0 }
  }

  const prev = rateLimitQueues.get(bucketKey) || Promise.resolve()
  const next = prev.then(runCheck, runCheck)
  rateLimitQueues.set(bucketKey, next)
  try {
    return await next
  } finally {
    if (rateLimitQueues.get(bucketKey) === next) {
      rateLimitQueues.delete(bucketKey)
    }
  }
}

function isAllowedRedirectTarget(locationUrl: URL, originalTarget: URL): boolean {
  const validScheme = locationUrl.protocol === "https:" || isLocalHostname(locationUrl.hostname)
  if (!validScheme) return false
  if (locationUrl.origin === originalTarget.origin) return true
  return ALLOWED_WEBHOOK_REDIRECT_HOSTS.has(locationUrl.hostname)
}

async function postWebhookSafely(targetUrl: URL, payload: Record<string, unknown>): Promise<Response> {
  const signal = AbortSignal.timeout(12_000)
  let response = await fetch(targetUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
    redirect: "manual",
    signal,
  })
  for (let hop = 0; hop < 2 && (response.status === 302 || response.status === 303); hop++) {
    const location = response.headers.get("Location")
    await response.body?.cancel()
    if (!location) {
      throw new Error("Webhook redirect missing Location header")
    }
    const nextUrl = new URL(location, targetUrl)
    if (!isAllowedRedirectTarget(nextUrl, targetUrl)) {
      throw new Error(`Disallowed webhook redirect target: ${nextUrl.hostname}`)
    }
    response = await fetch(nextUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "manual",
      signal,
    })
  }
  return response
}

export async function handleContactRequest(request: Request, env: ContactEnv): Promise<Response> {
  if (request.method !== "POST") {
    return json({ ok: false, error: "Method not allowed" }, 405, { Allow: "POST" })
  }

  let locale = inferLocale(request)
  const requestOrigin = new URL(request.url).origin
  if (!isAllowedOrigin(request, requestOrigin)) {
    return json({ ok: false, error: msg(locale, "不正な送信元からのリクエストです。", "Request rejected due to invalid origin.") }, 403)
  }

  const parsedBody = await readBoundedJson(request, locale)
  if (!parsedBody.ok) {
    return json({ ok: false, error: parsedBody.error }, parsedBody.status)
  }

  locale = inferLocale(request, parsedBody.data.locale)
  const validated = validateContactInput(parsedBody.data, locale)
  if (!validated.ok) {
    return json(
      { ok: false, error: msg(locale, "入力内容を確認してください。", "Please check your entries and try again."), errors: validated.errors },
      400,
    )
  }

  if (validated.honeypot) {
    return json({ ok: true, id: "BL-0000" }, 200)
  }

  const rate = await checkRateLimit(request)
  if (!rate.allowed) {
    return json(
      {
        ok: false,
        error: msg(
          locale,
          "送信回数が上限に達しました。しばらく時間をおいてから再度お試しください。",
          "Rate limit exceeded. Please wait a few minutes before submitting again.",
        ),
      },
      429,
      { "Retry-After": String(rate.retryAfter) },
    )
  }

  const webhookUrl = (env.CONTACT_WEBHOOK_URL || "").trim()
  const webhookSecret = (env.CONTACT_WEBHOOK_SECRET || "").trim()
  if (!webhookUrl || !webhookSecret) {
    return json(
      {
        ok: false,
        error: msg(
          locale,
          "現在お問い合わせフォームの受付準備中です。しばらく時間をおいてお試しください。",
          "The contact form is temporarily unavailable. Please try again later.",
        ),
      },
      503,
    )
  }

  let targetUrl: URL
  try {
    targetUrl = new URL(webhookUrl)
    if (targetUrl.protocol !== "https:" && targetUrl.hostname !== "127.0.0.1") {
      throw new Error("Invalid protocol")
    }
  } catch {
    console.error("Invalid CONTACT_WEBHOOK_URL configuration")
    return json(
      {
        ok: false,
        error: msg(
          locale,
          "フォーム設定に不備があります。時間をおいてお試しください。",
          "Form configuration error. Please try again later.",
        ),
      },
      503,
    )
  }

  const payload = {
    secret: webhookSecret,
    category: validated.data.category,
    categoryLabel: validated.data.categoryLabel,
    priority: validated.data.priority,
    subject: escapeSheetFormula(validated.data.subject),
    message: escapeSheetFormula(validated.data.message),
    pageUrl: escapeSheetFormula(validated.data.pageUrl),
    replyContact: escapeSheetFormula(validated.data.replyContact),
    clientInfo: escapeSheetFormula(validated.data.clientInfo),
  }

  try {
    const upstream = await postWebhookSafely(targetUrl, payload)

    if (!upstream.ok) {
      console.error("Contact webhook returned HTTP", upstream.status)
      return json(
        {
          ok: false,
          error: msg(
            locale,
            "記録サービスとの通信に失敗しました。時間をおいて再度お試しください。",
            "Failed to communicate with the submission service. Please try again later.",
          ),
        },
        502,
      )
    }

    const result = (await upstream.json().catch(() => null)) as { ok?: boolean; id?: string; error?: string } | null
    if (!result?.ok) {
      console.error("Contact webhook rejected payload", result?.error || "unknown")
      return json(
        {
          ok: false,
          error: msg(
            locale,
            "記録処理に失敗しました。時間をおいて再度お試しください。",
            "Failed to record your submission. Please try again later.",
          ),
        },
        502,
      )
    }

    return json({ ok: true, id: typeof result.id === "string" ? result.id : null }, 200)
  } catch (error) {
    console.error("Contact webhook fetch failed", String(error))
    return json(
      {
        ok: false,
        error: msg(
          locale,
          "記録サービスへの接続がタイムアウトしました。時間をおいて再度お試しください。",
          "Connection to the submission service timed out. Please try again later.",
        ),
      },
      502,
    )
  }
}
