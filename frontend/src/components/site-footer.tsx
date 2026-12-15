"use client"

import { usePathname } from "next/navigation"
import Link from "@/components/document-link"
import { FanContentNotice } from "@/components/fan-content-notice"
import { getSiteSections } from "@/lib/site-sections"
import { useLocale } from "@/lib/locale-context"
import { switchLocaleHref } from "@/lib/i18n"

// Rendered at the end of <main>, so main's existing bottom padding still
// clears the mobile bottom navigation. Reuses the home footer styling.
export function SiteFooter() {
  const locale = useLocale()
  const pathname = usePathname() || "/"
  const sections = getSiteSections(locale)
  const targetLocale = locale === "en" ? "ja" : "en"
  const switchLabel = locale === "en" ? "日本語" : "English"

  return <footer className="arena-home-footer arena-site-footer !mt-12 flex-col !items-start !gap-3">
    <span>{locale === "en" ? <>BRAWL LAB <small>BRAWL STARS ANALYTICS</small></> : <>ブロラボ <small>BRAWL LAB</small></>}</span>
    <nav aria-label={locale === "en" ? "Site navigation" : "サイト内リンク"}><ul className="flex flex-wrap items-center gap-x-4 gap-y-0.5 sm:gap-y-2 text-xs font-bold">
      {sections.map(section => <li key={section.path}><Link prefetch={false} href={section.path} className="inline-flex items-center min-h-10 sm:min-h-0 py-1 text-muted-foreground hover:text-primary">{section.label}</Link></li>)}
      <li>
        <a
          href={switchLocaleHref(pathname, targetLocale)}
          hrefLang={targetLocale}
          lang={targetLocale}
          rel="nofollow"
          data-document-navigation="true"
          data-locale-switch="true"
          className="inline-flex items-center min-h-10 sm:min-h-0 py-1 text-muted-foreground hover:text-primary"
        >
          {switchLabel}
        </a>
      </li>
    </ul></nav>
    <p>{locale === "en" ? "Unofficial fan tool · Data: Official Brawl Stars API · Images: Brawlify" : "非公式ファンツール · データ：Brawl Stars公式API · 画像：Brawlify"}</p>
    <p className="break-words"><FanContentNotice /></p>
  </footer>
}
