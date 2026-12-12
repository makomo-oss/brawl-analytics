import { MainNav } from "@/components/main-nav"
import BrawlerDetailView from "@/app/brawlers/brawler-detail-view"
import BrawlerDirectoryView from "@/app/brawlers/brawler-directory-view"
import { Activity, startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { RuntimeHref, RuntimePathname, RuntimeRouter, type Navigate } from "./navigation"
import { ConditionDirectoryView, ConditionDetailView } from "@/components/condition-pages"
import type { PublicPage } from "@/lib/llm-data"
import HomeView from "@/app/home-view"
import TierView from "@/app/tier/tier-view"
import type { TierListData } from "@/lib/tier-data"
import type { InitialMatchups } from "@/lib/matchup-preview"
import PlayerView from "@/app/player/player-view"
import { PlayerFaq, PlayerHeader } from "@/app/player/player-intro"
import AboutView from "@/app/about/about-view"
import PrivacyView from "@/app/privacy/privacy-view"
import ContactView from "@/app/contact/contact-view"
import TermsView from "@/app/terms/terms-view"
import GuidesIndexView from "@/app/guides/guides-index-view"
import GuideDetailView from "@/app/guides/guide-detail-view"
import { getGuideBySlug } from "@/lib/guides"
import { SiteFooter } from "@/components/site-footer"
import { LanguageSuggestion } from "@/components/language-suggestion"
import DraftCompanionPage from "@/app/companion/companion-view"
import type { DraftCategories } from "@/lib/draft-categories"
import { createRouteLoader, isAdFreePath, isRuntimePath, shouldUseFullDocumentNavigation, type RouteDocument } from "./route-loader"
import { createScrollHistory } from "./scroll-history"
import { navigationDirection } from "@/lib/arena-navigation-motion"
import type { BrawlerSnapshot } from "@/lib/brawler-page-data"
import { applyBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { localeFromPath, localizePath, stripLocalePrefix, type Locale } from "@/lib/i18n"
import { LocaleProvider } from "@/lib/locale-context"

export type OverviewPage = ({ kind: "home"; path: string } | { kind: "tier"; path: string }) & {
  locale?: Locale
  tierData: TierListData
  gachiTierData?: TierListData
  initialMatchups: InitialMatchups
  catalog?: BrawlerSnapshot["catalog"]
}
export type ToolPage =
  | { kind: "player"; path: string; locale?: Locale }
  | { kind: "about"; path: string; locale?: Locale }
  | { kind: "privacy"; path: string; locale?: Locale }
  | { kind: "contact"; path: string; locale?: Locale }
  | { kind: "terms"; path: string; locale?: Locale }
  | { kind: "guides"; path: string; locale?: Locale }
  | { kind: "guide"; path: string; slug: string; locale?: Locale }
  | { kind: "companion"; path: string; categories: DraftCategories; locale?: Locale }
export type RuntimePage = PublicPage | OverviewPage | ToolPage

function PageView({ page, href }: { page: RuntimePage; href: string }) {
  const locale = page.locale || localeFromPath(page.path)
  if (page.kind === "player") return <>
    <PlayerHeader />
    <PlayerView defaultTag={new URL(href, "https://brawl-lab.sozai-hub.com").searchParams.get("tag") || ""} />
    <PlayerFaq />
  </>
  if (page.kind === "about") return <AboutView />
  if (page.kind === "privacy") return <PrivacyView />
  if (page.kind === "contact") return <ContactView />
  if (page.kind === "terms") return <TermsView />
  if (page.kind === "guides") return <GuidesIndexView />
  if (page.kind === "guide") {
    const guide = getGuideBySlug(page.slug, locale)
    return guide ? <GuideDetailView guide={guide} /> : <GuidesIndexView />
  }
  if (page.kind === "companion") {
    const params = new URL(href, "https://brawl-lab.sozai-hub.com").searchParams
    return <DraftCompanionPage initialCategories={page.categories} initialQueryMode={params.get("mode") || ""} initialQueryMap={params.get("map") || ""} />
  }
  return page.kind === "home" ? <HomeView initialTierData={page.tierData} initialMatchups={page.initialMatchups} /> : page.kind === "tier" ? <TierView initialTierData={page.tierData} initialGachiTierData={page.gachiTierData} initialMatchups={page.initialMatchups} /> : page.kind === "detail" ? <BrawlerDetailView data={page.data} /> : page.kind === "directory" ? <BrawlerDirectoryView entries={page.entries} /> : page.kind === "condition" ? <ConditionDetailView data={page.data} /> : <ConditionDirectoryView index={page.index} kind={page.category} />
}

const primaryBasePaths = new Set(["/", "/player", "/tier", "/brawlers", "/companion"])
const isPrimaryPath = (path: string) => primaryBasePaths.has(stripLocalePrefix(path))
type Visit = { page: RuntimePage; href: string }

function updateDocumentHead(html: string) {
  const source = new DOMParser().parseFromString(html, "text/html")
  const lang = source.documentElement.getAttribute("lang")
  if (lang) document.documentElement.setAttribute("lang", lang)
  // Only replace our metadata. Styles, runtime scripts and the app root persist.
  const selector = 'title, meta[name="description"], meta[name="robots"], meta[name^="twitter:"], meta[property^="og:"], link[rel="canonical"], link[rel="alternate"], link[rel="describedby"], script[type="application/ld+json"]'
  document.head.querySelectorAll(selector).forEach(node => node.remove())
  source.head.querySelectorAll(selector).forEach(node => document.head.appendChild(document.importNode(node, true)))
}

export function App({ page }: { page: RuntimePage }) {
  // Apply server-provided live catalog synchronously so SSR and initial hydration agree.
  if ("catalog" in page && Array.isArray(page.catalog)) {
    applyBrawlerCatalog({ brawlers: page.catalog }, { notify: false })
  }
  const [current, setCurrent] = useState<Visit>({ page, href: page.path })
  const [visits, setVisits] = useState<Visit[]>([{ page, href: page.path }])
  const [pending, setPending] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ href: string; mode: "push" | "replace" | "pop" } | null>(null)
  const [revision, setRevision] = useState(0)
  const [direction, setDirection] = useState<ReturnType<typeof navigationDirection>>("none")
  const displayedPath = useRef(page.path)
  const sequence = useRef(0)
  const restore = useRef<{ scroll: number; hash: string } | null>(null)
  const navigate = useRef<Navigate>((href, mode) => mode === "replace" ? window.location.replace(href) : window.location.assign(href))
  const loader = useMemo(() => createRouteLoader(), [])
  const currentLocale: Locale = current.page.locale || localeFromPath(current.page.path)
  const currentLocaleRef = useRef<Locale>(currentLocale)
  currentLocaleRef.current = currentLocale
  const router = useMemo(() => ({
    push: (href: string) => navigate.current(localizePath(href, currentLocaleRef.current), "push"),
    replace: (href: string) => navigate.current(localizePath(href, currentLocaleRef.current), "replace"),
  }), [])

  useLayoutEffect(() => {
    displayedPath.current = current.page.path
    const target = restore.current
    if (!target) return
    restore.current = null
    document.getElementById("main-content")?.focus({ preventScroll: true })
    let anchor: HTMLElement | null = null
    try { if (target.hash) anchor = document.getElementById(decodeURIComponent(target.hash.slice(1))) } catch { /* A malformed fragment still navigates to the page. */ }
    if (anchor) anchor.scrollIntoView({ behavior: "instant" })
    else window.scrollTo({ top: target.scroll, left: 0, behavior: "instant" })
  }, [revision, current.page.path])

  useEffect(() => {
    const originalRestoration = history.scrollRestoration
    history.scrollRestoration = "manual"
    const scrollHistory = createScrollHistory()
    // Keep server HTML deterministic; read deep-link query parameters on mount.
    const initialHref = location.pathname + location.search + location.hash
    setCurrent({ page, href: initialHref })
    setVisits([{ page, href: initialHref }])
    let scrollFrame = 0
    const onScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; scrollHistory.recordScroll() })
    }
    const onPageHide = () => scrollHistory.persist()
    const hasLoadedAds = () => Boolean(document.querySelector('script[src*="adsbygoogle.js"]'))
    const fullDocumentNavigate = (href: string, mode: "push" | "replace" | "pop") => {
      if (mode === "pop") location.reload()
      else if (mode === "replace") location.replace(href)
      else location.assign(href)
    }
    const perform = async (href: string, mode: "push" | "replace" | "pop" = "push", scroll = 0) => {
      const url = new URL(href, location.href)
      if (url.origin !== location.origin || !isRuntimePath(url.pathname) || shouldUseFullDocumentNavigation(hasLoadedAds(), url.pathname)) {
        fullDocumentNavigate(url.href, mode)
        return
      }
      const id = ++sequence.current
      setFailure(null)
      const nextHref = url.pathname + url.search + url.hash
      if (mode !== "pop" && nextHref === location.pathname + location.search + location.hash) { setPending(null); return }
      setPending(url.pathname)
      let routeDocument: RouteDocument
      try {
        routeDocument = await loader.load(url.pathname)
      } catch {
        if (id === sequence.current) { setPending(null); setFailure({ href: nextHref, mode }) }
        return
      }
      if (id !== sequence.current) return
      if (shouldUseFullDocumentNavigation(hasLoadedAds(), url.pathname, routeDocument.html)) {
        fullDocumentNavigate(url.href, mode)
        return
      }
      if (mode !== "pop" && !scrollHistory.commit(mode, nextHref)) {
        if (mode === "replace") location.replace(url.href)
        else location.assign(url.href)
        return
      }
      try {
        updateDocumentHead(routeDocument.html)
      } catch {
        /* Non-fatal head sync error must not abort navigation. */
      }
      if ("catalog" in routeDocument.page && Array.isArray(routeDocument.page.catalog)) {
        applyBrawlerCatalog({ brawlers: routeDocument.page.catalog })
      }
      const visit = { page: routeDocument.page, href: nextHref }
      const nextDirection = navigationDirection(
        stripLocalePrefix(displayedPath.current),
        stripLocalePrefix(url.pathname),
        mode,
        window.matchMedia("(max-width: 1023px)").matches,
      )
      restore.current = { scroll, hash: url.hash }
      startTransition(() => {
        setVisits(previous => {
          const retained = previous.filter(row => row.page.path !== visit.page.path)
          return [...retained.filter(row => isPrimaryPath(row.page.path)), visit]
        })
        setCurrent(visit)
        setDirection(nextDirection)
        setRevision(value => value + 1)
        setPending(null)
      })
    }
    navigate.current = (href, mode) => { void perform(href, mode) }
    const findLink = (event: Event) => event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = findLink(event)
      if (!link || link.hasAttribute("download") || link.hasAttribute("data-document-navigation") || link.hasAttribute("data-locale-switch") || (link.target && link.target !== "_self")) return
      const url = new URL(link.href, location.href)
      if (url.origin !== location.origin || !isRuntimePath(url.pathname) || (url.pathname === location.pathname && url.search === location.search && url.hash)) return
      event.preventDefault()
      void perform(url.href)
    }
    const onIntent = (event: Event) => {
      const link = findLink(event)
      if (!link?.closest(".arena-site-header, .arena-bottom-nav, .arena-hero-tool")) return
      const url = new URL(link.href, location.href)
      if (hasLoadedAds() && isAdFreePath(url.pathname)) return
      if (url.origin === location.origin && isPrimaryPath(url.pathname) && url.pathname !== location.pathname) void loader.load(url.pathname).catch(() => {})
    }
    const onPop = (event: PopStateEvent) => {
      const scroll = scrollHistory.resolvePop(event.state)
      void perform(location.href, "pop", scroll)
    }
    document.addEventListener("click", onClick)
    document.addEventListener("pointerover", onIntent)
    document.addEventListener("focusin", onIntent)
    window.addEventListener("popstate", onPop)
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("pagehide", onPageHide)
    return () => {
      history.scrollRestoration = originalRestoration
      if (scrollFrame) cancelAnimationFrame(scrollFrame)
      document.removeEventListener("click", onClick)
      document.removeEventListener("pointerover", onIntent)
      document.removeEventListener("focusin", onIntent)
      window.removeEventListener("popstate", onPop)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("pagehide", onPageHide)
    }
  }, [loader, page])

  const isEn = currentLocale === "en"
  const activeBase = stripLocalePrefix(current.page.path)

  return (
    <LocaleProvider locale={currentLocale}>
      <RuntimeRouter.Provider value={router}>
        <RuntimePathname.Provider value={activeBase}>
          <RuntimeHref.Provider value={current.href}>
            <div className="min-h-screen flex flex-col">
              <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-primary-foreground">
                {isEn ? "Skip to main content" : "メインコンテンツへスキップ"}
              </a>
              <MainNav />
              <LanguageSuggestion />
              {pending && (
                <div role="status" aria-live="polite" className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-primary/80 animate-pulse">
                  <span className="sr-only">{isEn ? "Loading page..." : "ページを読み込み中..."}</span>
                </div>
              )}
              {failure && (
                <div role="alert" className="mx-auto mt-3 max-w-2xl px-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-100">
                    <span>{isEn ? "Could not load the page. Check your connection and try again." : "ページの読み込みに失敗しました。通信状況をご確認のうえ再試行してください。"}</span>
                    <button type="button" onClick={() => navigate.current(failure.href, failure.mode)} className="rounded-lg bg-rose-500/20 px-3 py-1 font-bold text-rose-100 hover:bg-rose-500/30">
                      {isEn ? "Retry" : "再試行"}
                    </button>
                  </div>
                </div>
              )}
              <main id="main-content" tabIndex={-1} className={`container mx-auto w-full max-w-7xl flex-1 px-3 pt-2.5 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-12 focus:outline-none arena-route-motion arena-route-${direction}`} data-route-revision={revision}>
                {visits.map(visit => {
                  const visible = visit.page.path === current.page.path
                  const visitLocale = visit.page.locale || localeFromPath(visit.page.path)
                  return (
                    <Activity key={visit.page.path} mode={visible ? "visible" : "hidden"}>
                      <LocaleProvider locale={visitLocale}>
                        <RuntimePathname.Provider value={stripLocalePrefix(visit.page.path)}>
                          <RuntimeHref.Provider value={visit.href}>
                            <PageView page={visit.page} href={visit.href} />
                            <SiteFooter />
                          </RuntimeHref.Provider>
                        </RuntimePathname.Provider>
                      </LocaleProvider>
                    </Activity>
                  )
                })}
              </main>
            </div>
          </RuntimeHref.Provider>
        </RuntimePathname.Provider>
      </RuntimeRouter.Provider>
    </LocaleProvider>
  )
}
