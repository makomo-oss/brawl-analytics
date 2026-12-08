"use client";

import { BarChart3, BookOpen, Home, MessageSquarePlus, Swords, Trophy, Users } from "lucide-react";
import Link from "@/components/document-link";
import { BrawlerDirectoryLink } from "@/components/brawler-directory-link";
import { BurolaboIcon } from "@/components/brand-icon";
import { useArenaTabIndicator } from "@/components/use-arena-tab-indicator";
import { CONTACT_FROM_STORAGE_KEY } from "@/lib/contact";

const destinations = [
  { href: "/", label: "ホーム", icon: Home },
  { href: "/player", label: "戦績検索", icon: BarChart3 },
  { href: "/tier", label: "Tier表", icon: Trophy },
  { href: "/brawlers", label: "キャラ一覧", icon: Users },
  { href: "/companion", label: "ピック支援", icon: Swords },
  { href: "/guides", label: "攻略ガイド", icon: BookOpen },
];

function normalizePathname(pathname: string) {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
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

function Destination({ item, pathname, mobile = false }: { item: typeof destinations[number]; pathname: string; mobile?: boolean }) {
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
  const cleanPath = normalizePathname(pathname);
  const desktop = useArenaTabIndicator(cleanPath);
  const mobile = useArenaTabIndicator(cleanPath);
  const isContact = cleanPath === "/contact";
  return <>
    <a href="#main-content" className="arena-skip-link">メインコンテンツへ</a>
    <header className={`arena-site-header${visible ? "" : " is-hidden"}`}>
      <div className="arena-header-inner">
        <Link href="/" className="arena-brand" aria-label="ブロラボ ホーム">
          <BurolaboIcon size={32} />
          <span>ブロラボ<small>BRAWL LAB</small></span>
        </Link>
        <nav ref={desktop.navigation} className="arena-site-tabbar" aria-label="メインナビゲーション">
          <span ref={desktop.indicator} className="arena-nav-indicator arena-desktop-indicator" aria-hidden="true" />
          {destinations.map(item => <Destination key={item.href} item={item} pathname={cleanPath} />)}
        </nav>
        <Link
          href="/contact"
          className={`arena-header-contact${isContact ? " is-active" : ""}`}
          aria-current={isContact ? "page" : undefined}
          aria-label="お問い合わせ・要望"
          onClick={() => {
            if (cleanPath && !isContact) {
              try {
                window.sessionStorage.setItem(CONTACT_FROM_STORAGE_KEY, cleanPath);
              } catch {
                // Ignore storage restrictions.
              }
            }
          }}
        >
          <MessageSquarePlus aria-hidden="true" />
          <span>お問い合わせ</span>
        </Link>
      </div>
    </header>
    <nav ref={mobile.navigation} className={`arena-bottom-nav${visible ? "" : " is-hidden"}`} aria-label="モバイルナビゲーション">
      <span ref={mobile.indicator} className="arena-nav-indicator arena-mobile-indicator" aria-hidden="true" />
      {[destinations[3], destinations[1], destinations[2], destinations[4], destinations[5]].map(item =>
        <Destination key={item.href} item={item} pathname={pathname} mobile />)}
    </nav>
  </>;
}
