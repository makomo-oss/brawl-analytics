"use client"

import type { ReactNode } from "react"
import { useLocale } from "@/lib/locale-context"
import { localizePath } from "@/lib/i18n"

type Props = {
  href?: string
  name: string
  className: string
  onPreview: () => void
  onIntent?: () => void
  children: ReactNode
}

// Keep the quick preview while exposing the full analysis URL to crawlers,
// JavaScript-free navigation, and the browser's open-in-new-tab controls.
export function BrawlerPreviewLink({ href, name, className, onPreview, onIntent, children }: Props) {
  const locale = useLocale()
  const props = {
    className,
    "aria-label": locale === "en" ? `${name} details` : `${name}の詳細`,
    "aria-haspopup": "dialog" as const,
    onPointerEnter: onIntent,
    onFocus: onIntent,
    onTouchStart: onIntent,
  }
  if (!href) return <button type="button" {...props} onClick={onPreview}>{children}</button>

  const resolvedHref = localizePath(href, locale)
  return <a href={resolvedHref} {...props} onClick={event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onPreview()
  }} onKeyDown={event => {
    if (event.key !== " " || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onPreview()
  }}>{children}</a>
}
