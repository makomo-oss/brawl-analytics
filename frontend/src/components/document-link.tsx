"use client"

import type { AnchorHTMLAttributes } from "react"
import { useLocale } from "@/lib/locale-context"
import { localizePath } from "@/lib/i18n"

// Real anchors work before hydration and in new tabs. The shared Pages router
// enhances supported clicks without requesting Next's RSC payload.
export default function DocumentLink({
  prefetch,
  href,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean; "data-locale-switch"?: string }) {
  void prefetch
  const locale = useLocale()
  const isLocaleSwitch = "data-locale-switch" in props && props["data-locale-switch"] !== undefined
  const resolvedHref = typeof href === "string" && !isLocaleSwitch ? localizePath(href, locale) : href
  return <a href={resolvedHref} {...props} />
}
