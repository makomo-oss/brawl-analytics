import type { AnchorHTMLAttributes } from "react"
import { useLocale } from "@/lib/locale-context"
import { localizePath } from "@/lib/i18n"

// Real anchors are progressively enhanced by the shared Pages router.
export default function Link({
  prefetch: _prefetch,
  href,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean; "data-locale-switch"?: string }) {
  void _prefetch
  const locale = useLocale()
  const isLocaleSwitch = "data-locale-switch" in props && props["data-locale-switch"] !== undefined
  const resolvedHref = typeof href === "string" && !isLocaleSwitch ? localizePath(href, locale) : href
  return <a href={resolvedHref} {...props} />
}
