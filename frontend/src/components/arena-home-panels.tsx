"use client";

import { ArrowRight, BarChart3, Sparkles, Swords, Trophy, Users } from "lucide-react";
import Link from "@/components/document-link";
import { useLocale } from "@/lib/locale-context";
import { BrawlerDirectoryLink } from "@/components/brawler-directory-link";

/** Decorative characters introduce the existing draft tool, without invented scores. */
export function ArenaHeroStage() {
  const locale = useLocale();
  const isEn = locale === "en";
  return <aside className="arena-home-stage" aria-label={isEn ? "Ban & Pick Draft Assistant" : "BAN・Pick支援"}>
    <span className="arena-stage-corner is-tl" aria-hidden="true" />
    <span className="arena-stage-corner is-tr" aria-hidden="true" />
    <span className="arena-stage-corner is-bl" aria-hidden="true" />
    <span className="arena-stage-corner is-br" aria-hidden="true" />
    <div className="arena-stage-grid" aria-hidden="true" />
    <div className="arena-stage-label"><span>THE MATCHUP LAB</span><span>BAN / PICK</span></div>
    <span className="arena-stage-watermark" aria-hidden="true">PLAY<br />TO WIN</span>
    <div className="arena-fighter arena-fighter-amber" aria-hidden="true">
      <span className="arena-fighter-role">
        <span className="arena-fighter-role-icon"><Sparkles /></span>
        <span>CONTROLLER</span>
      </span>
      <img src="/images/arena/amber.png" alt="" width={284} height={365} decoding="async" />
      <span className="arena-fighter-name">AMBER{isEn ? <small>CONTROLLER</small> : <small>アンバー</small>}</span>
    </div>
    <span className="arena-stage-versus" aria-hidden="true">VS</span>
    <div className="arena-fighter arena-fighter-spike" aria-hidden="true">
      <span className="arena-fighter-role">
        <span className="arena-fighter-role-icon"><Sparkles /></span>
        <span>DAMAGE DEALER</span>
      </span>
      <img src="/images/arena/spike.png" alt="" width={262} height={309} decoding="async" />
      <span className="arena-fighter-name">SPIKE{isEn ? <small>DAMAGE DEALER</small> : <small>スパイク</small>}</span>
    </div>
    <span className="arena-stage-sticker" aria-hidden="true">{isEn ? "Win the matchup." : "相性で、差をつけろ。"}</span>
    <Link href="/companion" className="arena-stage-action"><span><Swords aria-hidden="true" />{isEn ? "Open Draft Assistant" : "ピック支援をはじめる"}</span><ArrowRight aria-hidden="true" /></Link>
  </aside>;
}

type ToolLink = { key: string; href: string; icon: typeof BarChart3; title: string; caption: string; className: string };

const toolLinksJa: ToolLink[] = [
  { key: "player", href: "/player", icon: BarChart3, title: "自分を知る", caption: "戦績・勝率推移", className: "arena-tool-player" },
  { key: "tier", href: "/tier", icon: Trophy, title: "環境を読む", caption: "最強キャラTier表", className: "arena-tool-meta is-gold" },
  { key: "brawlers", href: "/brawlers", icon: Users, title: "相棒を探す", caption: "キャラ一覧", className: "arena-tool-brawlers is-purple" },
  { key: "companion", href: "/companion", icon: Swords, title: "ピックを決める", caption: "BAN・ピック支援", className: "arena-tool-draft is-emerald" },
];

const toolLinksEn: ToolLink[] = [
  { key: "player", href: "/player", icon: BarChart3, title: "Know Your Game", caption: "Player stats & trends", className: "arena-tool-player" },
  { key: "tier", href: "/tier", icon: Trophy, title: "Read the Meta", caption: "Tier list", className: "arena-tool-meta is-gold" },
  { key: "brawlers", href: "/brawlers", icon: Users, title: "Find Your Main", caption: "All brawlers", className: "arena-tool-brawlers is-purple" },
  { key: "companion", href: "/companion", icon: Swords, title: "Nail the Draft", caption: "Ban & pick assistant", className: "arena-tool-draft is-emerald" },
];

/** Compact entry points to the four core tools, placed right below the hero stage. */
export function ArenaToolLinks() {
  const locale = useLocale();
  const tools = locale === "en" ? toolLinksEn : toolLinksJa;
  return <nav className="arena-hero-tools" aria-label={locale === "en" ? "Four core BRAWL LAB tools" : "ブロラボの4つのツール"}>
    {tools.map(tool => {
      const Icon = tool.icon;
      const body = <>
        <span className="arena-tool-icon"><Icon aria-hidden="true" /></span>
        <span className="arena-hero-tool-text"><strong>{tool.title}</strong><small>{tool.caption}</small></span>
      </>;
      const className = `arena-hero-tool ${tool.className}`;
      return tool.key === "brawlers"
        ? <BrawlerDirectoryLink key={tool.key} className={className}>{body}</BrawlerDirectoryLink>
        : <Link key={tool.key} href={tool.href} className={className}>{body}</Link>;
    })}
  </nav>;
}
