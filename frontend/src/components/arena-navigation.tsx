"use client";

import { BarChart3, BookOpen, Home, MessageSquarePlus, Swords, Trophy, Users } from "lucide-react";
import Link from "@/components/document-link";
import { BrawlerDirectoryLink } from "@/components/brawler-directory-link";
import { BurolaboIcon } from "@/components/brand-icon";
import { useArenaTabIndicator } from "@/components/use-arena-tab-indicator";
import { CONTACT_FROM_STORAGE_KEY } from "@/lib/contact";
import { useLocale } from "@/lib/locale-context";
import { stripLocalePrefix, type Locale } from "@/lib/i18n";

function getDestinations(locale: Locale) {
  return [
    { href: "/", label: locale === "en" ? "Home" : "ホーム", icon: Home },
    { href: "/player", label: locale === "en" ? "Stats" : "戦績検索", icon: BarChart3 },
    { href: "/tier", label: locale === "en" ? "Tier List" : "Tier表", icon: Trophy },
    { href: "/brawlers", label: locale === "en" ? "Brawlers" : "キャラ一覧", icon: Users },
    { href: "/companion", label: locale === "en" ? "Draft" : "ピック支援", icon: Swords },
    { href: "/guides", label: locale === "en" ? "Guides" : "攻略ガイド", icon: BookOpen },
  ];
}

function normalizePathname(pathname: string) {
  const base = stripLocalePrefix(pathname || "/");
  if (!base || base === "/") return "/";
  return base.replace(/\/+$/, "") || "/";
}

function matchesRoute(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isCurrent(href: string, pathname: string) {
  const clean = normalizePathname(pathname);
  if (href === "/") return clean === "/";
  if (href === "/player") return matchesRoute(clean, "/player") || matchesRoute(clean, "/dashboard");
  if (href === "/tier") return matchesRoute(clean, "/tier") || matchesRoute(clean, "/tier-list") || matchesRoute(clean, "/modes") || matchesRoute(clean, "/maps");
  return matchesRoute(clean, href);
}

function Destination({ item, pathname, mobile = false }: { item: ReturnType<typeof getDestinations>[number]; pathname: string; mobile?: boolean }) {
  const active = isCurrent(item.href, pathname);
  const Icon = item.icon;
  const props = {
    className: `${mobile ? "arena-bottom-link" : "arena-tab-link"}${active ? " is-active" : ""}`,
    "aria-current": active ? "page" as const : undefined,
    children: <><Icon aria-hidden="true" /><span>{item.label}</span></>,
  };
  return item.href === "/brawlers" ? <BrawlerDirectoryLink {...props} /> : <Link href={item.href} {...props} />;
}

export function ArenaNavigation({ pathname, visible }: { pathname: string; visible: boolean }) {
  const locale = useLocale();
  const destinations = getDestinations(locale);
  const cleanPath = normalizePathname(pathname);
  const desktop = useArenaTabIndicator(cleanPath);
  const mobile = useArenaTabIndicator(cleanPath);
  const isContact = cleanPath === "/contact";
  return <>
    <a href="#main-content" className="arena-skip-link">{locale === "en" ? "Skip to main content" : "メインコンテンツへ"}</a>
    <header className={`arena-site-header${visible ? "" : " is-hidden"}`}>
      <div className="arena-header-inner">
        <Link href="/" className="arena-brand" aria-label={locale === "en" ? "BRAWL LAB Home" : "ブロラボ ホーム"}>
          <BurolaboIcon size={32} />
          <span>{locale === "en" ? <>BRAWL LAB<small>META ANALYTICS</small></> : <>ブロラボ<small>BRAWL LAB</small></>}</span>
        </Link>
        <nav ref={desktop.navigation} className="arena-site-tabbar" aria-label={locale === "en" ? "Main navigation" : "メインナビゲーション"}>
          <span ref={desktop.indicator} className="arena-nav-indicator arena-desktop-indicator" aria-hidden="true" />
          {destinations.map(item => <Destination key={item.href} item={item} pathname={cleanPath} />)}
        </nav>
        <Link
          href="/contact"
          className={`arena-header-contact${isContact ? " is-active" : ""}`}
          aria-current={isContact ? "page" : undefined}
          aria-label={locale === "en" ? "Contact & Feedback" : "お問い合わせ・要望"}
          onClick={() => {
            if (cleanPath && !isContact) {
              try {
                window.sessionStorage.setItem(CONTACT_FROM_STORAGE_KEY, pathname || cleanPath);
              } catch {
                // Ignore storage restrictions.
              }
            }
          }}
        >
          <MessageSquarePlus aria-hidden="true" />
          <span>{locale === "en" ? "Contact" : "お問い合わせ"}</span>
        </Link>
      </div>
    </header>
    <nav ref={mobile.navigation} className={`arena-bottom-nav${visible ? "" : " is-hidden"}`} aria-label={locale === "en" ? "Mobile navigation" : "モバイルナビゲーション"}>
      <span ref={mobile.indicator} className="arena-nav-indicator arena-mobile-indicator" aria-hidden="true" />
      {[destinations[3], destinations[1], destinations[2], destinations[4]].map(item =>
        <Destination key={item.href} item={item} pathname={cleanPath} mobile />)}
    </nav>
  </>;
}
