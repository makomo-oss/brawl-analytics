"use client"

import Link from "@/components/document-link"
import { ArrowRight, BookOpen, Clock } from "lucide-react"
import { getGuides, GUIDES_REVISED } from "@/lib/guides"
import { jstDate } from "@/lib/dates"
import { useLocale } from "@/lib/locale-context"

const heading = "text-[1.5rem] sm:text-4xl leading-tight font-extrabold tracking-tight bg-gradient-to-r from-primary via-purple-400 to-cyan-400 bg-clip-text text-transparent"

export default function GuidesIndexView() {
  const locale = useLocale()
  const isEn = locale === "en"
  const guides = getGuides(locale)
  const revised = jstDate(GUIDES_REVISED, locale)
  return <div className="arena-workspace max-w-5xl mx-auto space-y-6 sm:space-y-8">
    <header className="space-y-3">
      <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-primary uppercase">
        <BookOpen className="w-4 h-4" aria-hidden="true" />
        STRATEGY &amp; DATA GUIDES
      </p>
      <h1 className={heading}>{isEn ? "Brawl Stars Strategy Guides" : "ブロスタ攻略ガイド"}</h1>
      <p className="text-sm sm:text-base leading-relaxed text-muted-foreground max-w-3xl">
        {isEn
          ? "Practical guides to Ranked ban/pick drafting, reading tier lists and win rates accurately, mastering every game mode, understanding matchups, and turning match stats into consistent climbs."
          : "ガチバトルのBAN・ピック戦略、Tier表と勝率データの正しい見方、各モードの立ち回り、対面相性や戦績振り返りまで、実戦で勝率を伸ばすための基礎とデータ活用法をまとめています。"}
      </p>
    </header>

    <section aria-label={isEn ? "Strategy guides list" : "攻略ガイド一覧"} className="grid gap-4 sm:grid-cols-2">
      {guides.map(guide => {
        const updated = jstDate(guide.updatedAt, locale)
        return <article key={guide.slug} className="group rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-primary/40 transition-colors min-w-0">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center rounded-full bg-primary/15 border border-primary/30 px-2.5 py-0.5 font-bold text-primary">
                {guide.category}
              </span>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {isEn ? `~${guide.readingMinutes} min read` : `約${guide.readingMinutes}分`}
              </span>
              {updated && <time dateTime={updated.iso} className="text-muted-foreground">{updated.long}</time>}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold leading-snug text-zinc-100 group-hover:text-primary transition-colors">
              <Link href={`/guides/${guide.slug}`} className="hover:underline">
                {guide.title}
              </Link>
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground break-words">
              {guide.description}
            </p>
          </div>
          <div className="pt-2 border-t border-zinc-800/60 flex items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {guide.keywords.slice(0, 3).map(keyword => (
                <span key={keyword} className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-800/70 text-zinc-400">
                  #{keyword}
                </span>
              ))}
            </div>
            <Link href={`/guides/${guide.slug}`} className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0">
              {isEn ? "Read guide" : "記事を読む"}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </article>
      })}
    </section>

    <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-5 sm:p-6 space-y-3">
      <h2 className="font-bold text-base sm:text-lg text-zinc-100">
        {isEn ? "Tools to Pair With These Guides" : "攻略ガイドとあわせて使いたい分析ツール"}
      </h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {isEn
          ? "Combine the drafting fundamentals and map concepts from these guides with live match statistics for repeatable results."
          : "記事で解説しているドラフト判断やマップ選びは、最新の対戦統計と組み合わせることで再現性が高まります。"}
      </p>
      <div className="flex flex-wrap gap-3 pt-1 text-xs font-bold">
        <Link href="/tier" className="rounded-xl border border-zinc-700/70 bg-zinc-800/50 px-3.5 py-2 text-zinc-200 hover:border-primary/50 hover:text-primary transition-colors">
          {isEn ? "View Brawler Tier List" : "最強キャラTier表を見る"}
        </Link>
        <Link href="/companion" className="rounded-xl border border-zinc-700/70 bg-zinc-800/50 px-3.5 py-2 text-zinc-200 hover:border-primary/50 hover:text-primary transition-colors">
          {isEn ? "Open Draft Assistant" : "BAN・ピック支援を使う"}
        </Link>
        <Link href="/player" className="rounded-xl border border-zinc-700/70 bg-zinc-800/50 px-3.5 py-2 text-zinc-200 hover:border-primary/50 hover:text-primary transition-colors">
          {isEn ? "Analyze Player Stats" : "自分の戦績を分析する"}
        </Link>
        <Link href="/brawlers" className="rounded-xl border border-zinc-700/70 bg-zinc-800/50 px-3.5 py-2 text-zinc-200 hover:border-primary/50 hover:text-primary transition-colors">
          {isEn ? "Browse Brawler Matchups" : "キャラ別の相性・勝率を見る"}
        </Link>
      </div>
    </section>

    <p className="text-xs text-muted-foreground">
      {revised && <>{isEn ? "Last updated: " : "最終更新："}<time dateTime={revised.iso}>{revised.long}</time> · </>}
      <Link href="/about" className="text-primary hover:underline">{isEn ? "Data Sources & Methodology" : "データの出典・集計方法"}</Link>
    </p>
  </div>
}
