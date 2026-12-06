// Public aggregate statistics only. Player lookups and synchronization must
// never share this cache. Keep it bounded and retry failures on the next call.
const TTL = 5 * 60_000
const values = new Map<string, { data: unknown; expires: number }>()
const pending = new Map<string, Promise<unknown>>()

function parsePublicUrl(url: string): URL {
  const base = typeof window !== "undefined" && window.location?.origin ? window.location.origin : "https://example.invalid"
  return new URL(url, base)
}

function createTimeoutSignal(ms: number): { signal: AbortSignal; cleanup: () => void } {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return { signal: AbortSignal.timeout(ms), cleanup: () => {} }
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  return { signal: controller.signal, cleanup: () => clearTimeout(timer) }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getCachedPublicStats<T = any>(url: string): T | undefined {
  let parsed: URL
  try {
    parsed = parsePublicUrl(url)
  } catch {
    return undefined
  }
  parsed.searchParams.sort()
  const cached = values.get(parsed.href)
  return cached && cached.expires > Date.now() ? structuredClone(cached.data) as T : undefined
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchPublicStats<T = any>(url: string): Promise<T> {
  const parsed = parsePublicUrl(url)
  if (!/^\/(?:api\/)?meta\/(tier-list|categories|characters\/[^/]+)$/.test(parsed.pathname)) throw new Error("Unsupported public statistics URL")
  parsed.searchParams.sort()
  const key = parsed.href
  const cached = values.get(key)
  if (cached && cached.expires > Date.now()) return structuredClone(cached.data) as T
  let request = pending.get(key)
  if (!request) {
    request = (async () => {
      const { signal, cleanup } = createTimeoutSignal(45_000)
      try {
        const response = await fetch(url, { signal })
        if (!response.ok) throw new Error(`Statistics API returned ${response.status}`)
        const data: unknown = await response.json()
        values.delete(key)
        if (values.size >= 32) values.delete(values.keys().next().value!)
        values.set(key, { data, expires: Date.now() + TTL })
        return data
      } finally {
        cleanup()
      }
    })().finally(() => pending.delete(key))
    pending.set(key, request)
  }
  // Draft analysis adds mode scores; return a copy so it cannot mutate cached data.
  return structuredClone(await request) as T
}
