import type { Locale } from "./i18n"

// Aggregate timestamps are UTC; older rows omit the zone suffix or use space separators.
export const normalizeDate = (date: string | null | undefined) => {
  if (!date || typeof date !== "string") return null
  const trimmed = date.trim().replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/, "$1T$2")
  if (!trimmed) return null
  const stamp = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed) ? trimmed : `${trimmed}Z`)
  return Number.isFinite(stamp) ? new Date(stamp).toISOString() : null
}

export interface JstDate { iso: string; long: string; short: string }

const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// Fixed +9h offset for Japanese (JST) and UTC for English so server, Worker and browser render the same text.
export function jstDate(date: string | null | undefined, locale: Locale = "ja"): JstDate | null {
  const iso = normalizeDate(date)
  if (!iso) return null
  if (locale === "en") {
    const utc = new Date(Date.parse(iso))
    const monthName = EN_MONTHS[utc.getUTCMonth()] || ""
    const day = utc.getUTCDate()
    const year = utc.getUTCFullYear()
    return { iso, long: `${monthName} ${day}, ${year}`, short: `${monthName} ${day}` }
  }
  const jst = new Date(Date.parse(iso) + 9 * 60 * 60 * 1000)
  const month = jst.getUTCMonth() + 1
  const day = jst.getUTCDate()
  return { iso, long: `${jst.getUTCFullYear()}年${month}月${day}日`, short: `${month}/${day}` }
}
