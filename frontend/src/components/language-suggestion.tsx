"use client"

import { useState, useSyncExternalStore } from "react"
import { usePathname } from "next/navigation"
import { useLocale } from "@/lib/locale-context"
import { LOCALE_COOKIE, parseLocaleCookie, switchLocaleHref, type Locale } from "@/lib/i18n"

// Suggests the other language version instead of redirecting automatically.
// Every visitor (and every crawler or Google tool) gets the URL it asked for;
// this banner only appears after hydration for people whose browser prefers
// the other language and who have not chosen a language yet.
function browserPrefersOther(locale: Locale): boolean {
  if (typeof navigator === "undefined") return false
  const first = (navigator.languages?.[0] || navigator.language || "").toLowerCase()
  if (!first) return false
  const prefersJa = first === "ja" || first.startsWith("ja-")
  return locale === "ja" ? !prefersJa : prefersJa
}

// Browser language and the locale cookie never change while the page is open,
// so there is nothing to subscribe to. The server snapshot is false, which keeps
// the server HTML identical for everyone and avoids a hydration mismatch.
const subscribe = () => () => {}

export function LanguageSuggestion() {
  const locale = useLocale()
  const pathname = usePathname() || "/"
  const suggested = useSyncExternalStore(
    subscribe,
    () => !parseLocaleCookie(document.cookie) && browserPrefersOther(locale),
    () => false,
  )
  const [dismissed, setDismissed] = useState(false)

  if (!suggested || dismissed) return null

  const target: Locale = locale === "ja" ? "en" : "ja"
  const dismiss = () => {
    const secure = window.location.protocol === "https:" ? "; Secure" : ""
    document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
    setDismissed(true)
  }

  return <div lang={target} className="mx-auto mt-2 max-w-2xl px-3 sm:px-4">
    <div role="region" aria-label={target === "en" ? "Language" : "言語"} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-xs text-foreground">
      <span>{target === "en" ? "This site is also available in English." : "日本語版もあります。"}</span>
      <span className="flex items-center gap-2">
        <a
          href={switchLocaleHref(pathname, target)}
          hrefLang={target}
          rel="nofollow"
          data-document-navigation="true"
          data-locale-switch="true"
          className="rounded-lg bg-primary/20 px-3 py-1 font-bold hover:bg-primary/30"
        >
          {target === "en" ? "English version" : "日本語で見る"}
        </a>
        <button type="button" onClick={dismiss} className="rounded-lg px-2 py-1 text-muted-foreground hover:text-foreground" aria-label={target === "en" ? "Dismiss" : "閉じる"}>
          ×
        </button>
      </span>
    </div>
  </div>
}
