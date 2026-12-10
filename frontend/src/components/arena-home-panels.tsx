"use client";

import { ArrowRight, ArrowUpRight, BarChart3, Sparkles, Swords, Trophy } from "lucide-react";
import Link from "@/components/document-link";
import { useLocale } from "@/lib/locale-context";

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

const toolsJa = [
  { number: "01", pill: "戦績・勝率推移", icon: BarChart3, href: "/player", title: "自分を知る", eyebrow: "YOUR PERFORMANCE", lead: "戦績の中に、あなたの強み。", description: "得意キャラ・メタギャップ・クラブ分析まで。自分のプレイを、データで振り返ろう。", action: "ダッシュボードへ", className: "arena-tool-player is-sky" },
  { number: "02", pill: "勝率・使用率・ランク別", icon: Trophy, href: "/tier", title: "環境を読む", eyebrow: "READ THE META", lead: "次の試合に、誰を連れていく？", description: "勝率・使用率・ランク別の環境をチェック。モードやマップに合うキャラを見つけよう。", action: "最強キャラTier表へ", className: "arena-tool-meta is-gold" },
  { number: "03", pill: "6 BAN・1-2-2-1対応", icon: Swords, href: "/companion", title: "ピックを決める", eyebrow: "MAKE YOUR NEXT MOVE", lead: "その一手に、理由がある。", description: "味方のシナジー、相手へのカウンター、マップ適性。編成から、次の候補を探そう。", action: "BAN・Pick支援へ", className: "arena-tool-draft is-emerald" },
];

const toolsEn = [
  { number: "01", pill: "Stats & Win Rate Trends", icon: BarChart3, href: "/player", title: "Know Your Game", eyebrow: "YOUR PERFORMANCE", lead: "Your edge is in your match history.", description: "Best brawlers, meta gaps, and club analysis. Review your gameplay with real data.", action: "Open Player Stats", className: "arena-tool-player is-sky" },
  { number: "02", pill: "Win Rate · Pick Rate · Ranked", icon: Trophy, href: "/tier", title: "Read the Meta", eyebrow: "READ THE META", lead: "Who should you bring next match?", description: "Track win rates, pick rates, and Ranked performance to find the strongest picks for every mode and map.", action: "View Tier List", className: "arena-tool-meta is-gold" },
  { number: "03", pill: "6 Bans · 1-2-2-1 Order", icon: Swords, href: "/companion", title: "Nail the Draft", eyebrow: "MAKE YOUR NEXT MOVE", lead: "Every pick backed by numbers.", description: "Ally synergy, enemy counters, and map fit combined to surface your best next pick.", action: "Open Draft Assistant", className: "arena-tool-draft is-emerald" },
];

export function ArenaToolCards() {
  const locale = useLocale();
  const tools = locale === "en" ? toolsEn : toolsJa;
  return <nav className="arena-tool-cards" aria-label={locale === "en" ? "Three core BRAWL LAB tools" : "ブロラボの3つの攻略ツール"}>
    {tools.map(tool => {
      const Icon = tool.icon;
      return <Link key={tool.href} href={tool.href} className={`arena-tool-card ${tool.className}`}>
        <div className="arena-tool-top">
          <span className="arena-tool-icon"><Icon aria-hidden="true" /></span>
          <div className="arena-tool-top-meta">
            <span className="arena-tool-pill">{tool.pill}</span>
            <span className="arena-tool-number">{tool.number}</span>
          </div>
        </div>
        <div className="arena-tool-body">
          <span className="arena-tool-eyebrow">{tool.eyebrow}</span>
          <h2>{tool.title}</h2>
          <p className="arena-tool-lead">{tool.lead}</p>
          <p className="arena-tool-description">{tool.description}</p>
          <span className="arena-tool-action">{tool.action}<ArrowUpRight aria-hidden="true" /></span>
        </div>
      </Link>;
    })}
  </nav>;
}
