"use client"

import type { AnchorHTMLAttributes } from "react"
import { useLocale } from "@/lib/locale-context"
import { localizePath } from "@/lib/i18n"

export function BrawlerDirectoryLink(props: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const locale = useLocale()
  // The shared Pages router enhances this anchor; direct/new-tab visits still
  // receive a complete character directory document.
  // eslint-disable-next-line @next/next/no-html-link-for-pages
  return <a href={localizePath("/brawlers", locale)} {...props} />
}
