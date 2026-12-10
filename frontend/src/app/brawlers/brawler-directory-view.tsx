"use client"

import { useState } from "react"
import Link from "@/components/document-link"
import Image from "next/image"
import { ArrowLeft, Search, Users, X } from "lucide-react"
import type { brawlerEntries, Cohort } from "@/lib/brawler-page-data"
import { brawlerRarityLabel, filterAndSortBrawlers, getDirectorySorts, type DirectorySort } from "@/lib/brawler-directory"
import { FaqSection } from "@/components/faq-section"
import { brawlersDirectoryFaq } from "@/lib/faq"
import { useLocale } from "@/lib/locale-context"
import { getBrawlerDisplayName } from "@/lib/brawlers"

const controlStyle = "h-11 w-full rounded-xl border text-base sm:text-sm outline-none transition-colors"

export default function BrawlerDirectoryView({ entries }: { entries: ReturnType<typeof brawlerEntries> }) {
  const locale = useLocale()
  const isEn = locale === "en"
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<DirectorySort>("japanese")
  const [cohort, setCohort] = useState<Cohort>("global")
  const [rarityFilter, setRarityFilter] = useState<number | "all">("all")

  const sorts = getDirectorySorts(locale)
  const rarityOptions = Array.from(
    entries.reduce((map, entry) => {
      if (entry.rarity?.id != null && !map.has(entry.rarity.id)) {
        map.set(entry.rarity.id, brawlerRarityLabel(entry, locale))
      }
      return map
    }, new Map<number, string>())
  ).sort((a, b) => a[0] - b[0])

  const sortedAndSearched = filterAndSortBrawlers(entries, query, sort, cohort, locale)
  const visible = rarityFilter === "all"
    ? sortedAndSearched
    : sortedAndSearched.filter((entry) => entry.rarity?.id === rarityFilter)

  return (
    <div className="arena-workspace arena-directory max-w-7xl mx-auto space-y-3.5 sm:space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="arena-dir-header">
        <div className="space-y-1 sm:space-y-1.5 min-w-0">
          <nav aria-label={isEn ? "Breadcrumb" : "パンくず"} className="text-xs text-muted-foreground">
            <Link href="/" className="hover:text-primary">{isEn ? "Home" : "ホーム"}</Link>
            <span aria-hidden="true"> / </span>
            <span aria-current="page">{isEn ? "Brawlers" : "キャラ一覧"}</span>
          </nav>
          <p className="arena-dir-eyebrow">JEWEL RARITY DIRECTORY</p>
          <h1 className="flex items-center gap-2 sm:gap-2.5 text-[1.5rem] sm:text-3xl leading-tight font-extrabold tracking-tight">
            <Users aria-hidden="true" className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
            <span className="tabular-nums">
              <span className="inline-block">{isEn ? "All Brawlers" : "キャラ一覧"}</span>{" "}
              <span className="inline-block text-[0.82em] text-slate-300 font-bold">({visible.length} / {entries.length})</span>
            </span>
          </h1>
        </div>

        <div className="arena-tier-seg-group arena-dir-cohort-switch shrink-0" role="group" aria-label={isEn ? "Switch dataset cohort" : "集計対象切替"}>
          <button
            type="button"
            className={`arena-tier-seg-btn ${cohort === "global" ? "is-active" : ""}`}
            aria-pressed={cohort === "global"}
            onClick={() => setCohort("global")}
          >
            {isEn ? "Global" : "全体"}
          </button>
          <button
            type="button"
            className={`arena-tier-seg-btn ${cohort === "gachi" ? "is-active" : ""}`}
            aria-pressed={cohort === "gachi"}
            onClick={() => setCohort("gachi")}
          >
            {isEn ? "Ranked" : "ガチバトル"}
          </button>
        </div>
      </header>

      <section aria-label={isEn ? "Find a brawler" : "キャラを探す"} className="arena-dir-filterbar">
        <div className="arena-dir-controls">
          <div className="relative flex-1 min-w-0">
            <label htmlFor="brawler-search" className="sr-only">{isEn ? "Search brawler name" : "キャラ名を検索"}</label>
            <Search aria-hidden="true" className="absolute left-3 top-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input
              id="brawler-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={isEn ? "Search brawlers" : "キャラ名検索"}
              autoComplete="off"
              className={`${controlStyle} pl-9 ${query ? "pr-10" : "pr-3"} [&::-webkit-search-cancel-button]:appearance-none`}
            />
            {query && (
              <button
                type="button"
                aria-label={isEn ? "Clear search" : "検索をクリア"}
                onClick={() => setQuery("")}
                className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="w-full sm:w-56 shrink-0">
            <label htmlFor="brawler-sort" className="sr-only">{isEn ? "Sort by" : "並び替え"}</label>
            <select
              id="brawler-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as DirectorySort)}
              className={`${controlStyle} px-3`}
            >
              {Object.entries(sorts).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="arena-dir-rarity-pills arena-hscroll-fade" role="group" aria-label={isEn ? "Rarity filter" : "レア度フィルター"}>
          <button
            type="button"
            className={`arena-tier-seg-btn ${rarityFilter === "all" ? "is-active" : ""}`}
            aria-pressed={rarityFilter === "all"}
            onClick={() => setRarityFilter("all")}
          >
            {isEn ? "All" : "すべて"}
          </button>
          {rarityOptions.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`arena-tier-seg-btn ${rarityFilter === id ? "is-active" : ""}`}
              aria-pressed={rarityFilter === id}
              onClick={() => setRarityFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <p role="status" aria-live="polite" className="sr-only">
          {isEn ? `${visible.length} of ${entries.length} brawlers` : `${visible.length} / ${entries.length}キャラ`}
        </p>
        {sort === "win_rate" && (
          <p className="text-xs text-muted-foreground">
            {isEn ? "Brawlers with low sample size appear at the bottom." : "データ不足のキャラは末尾に表示"}
          </p>
        )}
      </section>

      <div className="arena-jewel-grid">
        {visible.map((entry) => {
          const rarity = brawlerRarityLabel(entry, locale)
          const displayName = isEn ? getBrawlerDisplayName(entry.name, "en") : entry.nameJa
          const tier = entry.tiers?.[cohort] || "N/A"
          const stats = entry.directoryStats[cohort]
          const wrClass = stats && stats.sample_sufficient
            ? stats.win_rate >= 53
              ? "is-high"
              : stats.win_rate >= 50
                ? "is-mid"
                : "is-low"
            : "is-low"

          return (
            <Link
              key={entry.slug}
              prefetch={false}
              href={`/brawlers/${entry.slug}`}
              title={rarity}
              data-rarity={entry.rarity?.id ?? "unknown"}
              className="arena-jewel-card group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <div className="arena-jewel-top">
                <span className="arena-tier-badge" data-tier={tier}>{tier}</span>
                {stats && (
                  <span className={`arena-jewel-wr-chip ${wrClass}`}>
                    {stats.sample_sufficient ? `${stats.win_rate.toFixed(1)}%` : (isEn ? "Low sample" : "データ不足")}
                  </span>
                )}
              </div>

              <div className="arena-jewel-art">
                {entry.imageUrl ? (
                  <Image src={entry.imageUrl} alt="" width={112} height={112} />
                ) : (
                  <span className="arena-jewel-fallback" aria-hidden="true">
                    {displayName.slice(0, 2)}
                  </span>
                )}
              </div>

              <span aria-hidden="true" className="arena-jewel-scrim" />

              <div className="arena-jewel-footer">
                <span className="arena-jewel-name block">{displayName}</span>
                <span className="sr-only">{isEn ? `Rarity: ${rarity}` : `レア度：${rarity}`}</span>
                {stats && (
                  <span className="arena-jewel-sub">
                    <span>{isEn ? `Pick ${stats.use_rate.toFixed(2)}%` : `使用率 ${stats.use_rate.toFixed(2)}%`}</span>
                  </span>
                )}
              </div>
            </Link>
          )
        })}
      </div>

      {!visible.length && (
        <div className="py-10 text-center space-y-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.02]">
          <p className="text-sm text-muted-foreground">{isEn ? "No matching brawlers found." : "一致するキャラが見つかりません"}</p>
          <button
            type="button"
            onClick={() => {
              setQuery("")
              setRarityFilter("all")
            }}
            className="text-sm font-bold text-primary hover:underline"
          >
            {isEn ? "Reset filters" : "条件をクリア"}
          </button>
        </div>
      )}

      <section aria-labelledby="brawler-directory-guide-title" className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-2.5">
        <h2 id="brawler-directory-guide-title" className="font-bold text-base sm:text-lg text-zinc-100">
          {isEn ? "How to Use the Brawler Directory" : "キャラ一覧の使い方と勝率・Tierの読み方"}
        </h2>
        {isEn ? (
          <>
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
              Compare tiers, win rates, and pick rates across all {entries.length} brawlers in both Global and Ranked (Mythic+) queues. Switch cohorts at the top right, or combine rarity filters and sorting to quickly spot high-win-rate upgrades and staple meta picks.
            </p>
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
              Brawlers with small match counts are marked &quot;Low sample&quot; to avoid noisy outliers. Click any brawler to dive into their best modes, top maps, favorable matchups, hard counters, and best ally synergies.
            </p>
            <nav aria-label="Brawler analysis guides" className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs sm:text-sm font-bold text-primary">
              <Link prefetch={false} href="/guides/how-to-read-tier-and-winrate" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">How to Read Tier Lists &amp; Win Rates</Link>
              <Link prefetch={false} href="/guides/matchup-counter-and-synergy" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">Matchups, Counters &amp; Synergies</Link>
              <Link prefetch={false} href="/guides" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">All Strategy Guides</Link>
            </nav>
          </>
        ) : (
          <>
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
              全{entries.length}キャラのTier・勝率・使用率を、全体とガチバトル（エリート以上）の対戦データで一覧比較できます。右上の切替ボタンで集計対象を変更でき、レア度フィルターや並び替えを使えば「育成優先度が高い高勝率キャラ」や「よく使われている環境キャラ」を素早く絞り込めます。
            </p>
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
              集計件数が少ないキャラは一時的な偏りを防ぐため「データ不足」と表示しています。気になるキャラを選ぶと、モード別・マップ別の勝率や有利・不利な対面相性、相性のよい味方データまで詳細に確認できます。統計データの見方を詳しく知りたい場合は、攻略ガイドもあわせてご覧ください。
            </p>
            <nav aria-label="キャラ分析ガイド" className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs sm:text-sm font-bold text-primary">
              <Link prefetch={false} href="/guides/how-to-read-tier-and-winrate" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">Tier表・勝率の正しい読み方</Link>
              <Link prefetch={false} href="/guides/matchup-counter-and-synergy" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">対面相性と味方シナジーの考え方</Link>
              <Link prefetch={false} href="/guides" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">攻略ガイド一覧</Link>
            </nav>
          </>
        )}
      </section>

      <nav aria-label={isEn ? "Related rankings" : "関連ランキング"} className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-primary pt-1">
        <Link href="/modes" className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:underline">{isEn ? "Rankings by Mode" : "モード別ランキング"}</Link>
        <Link href="/maps" className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:underline">{isEn ? "Rankings by Map" : "マップ別ランキング"}</Link>
        <Link href="/tier" className="inline-flex items-center gap-2 min-h-10 sm:min-h-0 py-1 text-sm font-bold text-primary hover:underline transition-colors">
          <ArrowLeft aria-hidden="true" className="w-4 h-4" />{isEn ? "Brawler Tier List" : "最強キャラランキング（Tier表）"}
        </Link>
      </nav>
      <FaqSection id="faq-brawlers" items={brawlersDirectoryFaq(entries.length, locale)} />
    </div>
  )
}
