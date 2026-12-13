"use client"

import { useState } from "react"
import Link from "@/components/document-link"
import Image from "next/image"
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, ChevronDown, Search, Users, X } from "lucide-react"
import type { brawlerEntries, Cohort } from "@/lib/brawler-page-data"
import { brawlerRarityLabel, defaultSortDirection, filterAndSortBrawlers, getDirectorySorts, getDirectorySortSubjects, sortDirectionLabel, type DirectorySort, type SortDirection } from "@/lib/brawler-directory"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { FaqSection } from "@/components/faq-section"
import { brawlersDirectoryFaq } from "@/lib/faq"
import { useLocale } from "@/lib/locale-context"
import { getBrawlerDisplayName } from "@/lib/brawlers"

function RarityGem({ id }: { id: number | "all" }) {
  return <span aria-hidden="true" className="arena-rarity-gem" data-rarity={id} />
}

const controlStyle = "h-11 w-full rounded-xl border text-base sm:text-sm outline-none transition-colors"

export default function BrawlerDirectoryView({ entries }: { entries: ReturnType<typeof brawlerEntries> }) {
  const locale = useLocale()
  const isEn = locale === "en"
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<DirectorySort>("japanese")
  const [direction, setDirection] = useState<SortDirection>(defaultSortDirection.japanese)
  const [cohort, setCohort] = useState<Cohort>("global")
  const [rarityFilter, setRarityFilter] = useState<number | "all">("all")
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerKind, setPickerKind] = useState<"rarity" | "sort">("rarity")

  const sorts = getDirectorySorts(locale)
  const subjects = getDirectorySortSubjects(locale)
  const sortKeys = Object.keys(sorts) as DirectorySort[]
  // Picking another item starts at its natural direction (あ→ん for names, 高い順 for numbers);
  // picking the item that is already selected flips the direction instead. An explicit
  // direction (from the arrow in the phone sheet) is applied as given.
  const pickSort = (key: DirectorySort, next?: SortDirection) => {
    if (next) {
      setSort(key)
      setDirection(next)
      return
    }
    if (key === sort) {
      setDirection((current) => (current === "asc" ? "desc" : "asc"))
      return
    }
    setSort(key)
    setDirection(defaultSortDirection[key])
  }
  const directionLabel = sortDirectionLabel(sort, direction, locale)
  const DirectionArrow = direction === "asc" ? ArrowUp : ArrowDown
  const flipHint = isEn ? "press again to reverse" : "もう一度押すと逆順"
  const rarityOptions = Array.from(
    entries.reduce((map, entry) => {
      const id = entry.rarity?.id
      if (id == null) return map
      const current = map.get(id)
      if (current) current.count += 1
      else map.set(id, { id, label: brawlerRarityLabel(entry, locale), count: 1 })
      return map
    }, new Map<number, { id: number; label: string; count: number }>()).values()
  ).sort((a, b) => a.id - b.id)
  const selectedRarityLabel = rarityFilter === "all"
    ? (isEn ? "All" : "すべて")
    : rarityOptions.find((option) => option.id === rarityFilter)?.label ?? (isEn ? "All" : "すべて")

  const openPicker = (kind: "rarity" | "sort") => {
    setPickerKind(kind)
    setPickerOpen(true)
  }
  const choose = (apply: () => void) => {
    apply()
    setPickerOpen(false)
  }

  const sortedAndSearched = filterAndSortBrawlers(entries, query, sort, cohort, locale, direction)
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
        <div className="arena-dir-toolbar">
          <div className="arena-dir-search relative min-w-0">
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

          <div className="arena-dir-sort-seg">
            <span className="arena-dir-filter-label" aria-hidden="true">{isEn ? "Sort" : "並び順"}</span>
            <div className="arena-tier-seg-group" role="group" aria-label={isEn ? "Sort by" : "並び替え"}>
              {sortKeys.map((key) => {
                const active = sort === key
                return (
                  <button
                    key={key}
                    type="button"
                    className={`arena-tier-seg-btn arena-dir-sort-btn ${active ? "is-active" : ""}`}
                    aria-pressed={active}
                    aria-label={active ? `${subjects[key]} ${directionLabel}（${flipHint}）` : subjects[key]}
                    title={active ? `${directionLabel}（${flipHint}）` : undefined}
                    onClick={() => pickSort(key)}
                  >
                    {subjects[key]}
                    {active && <DirectionArrow aria-hidden="true" className="arena-dir-sort-arrow" />}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="arena-dir-pickers">
          <div className={`arena-dir-picker ${rarityFilter !== "all" ? "is-set" : ""}`}>
            <button type="button" className="arena-dir-picker-main" aria-haspopup="dialog" onClick={() => openPicker("rarity")}>
              <RarityGem id={rarityFilter} />
              <span className="arena-dir-picker-key">{isEn ? "Rarity" : "レア度"}</span>
              <span className="arena-dir-picker-value">{selectedRarityLabel}</span>
              {rarityFilter === "all" && <ChevronDown aria-hidden="true" className="arena-dir-picker-end" />}
            </button>
            {rarityFilter !== "all" && (
              <button
                type="button"
                className="arena-dir-picker-clear"
                aria-label={isEn ? "Clear rarity filter" : "レア度の絞り込みを解除"}
                onClick={() => setRarityFilter("all")}
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="arena-dir-picker is-sort">
            <button type="button" className="arena-dir-picker-main" aria-haspopup="dialog" onClick={() => openPicker("sort")}>
              <ArrowUpDown aria-hidden="true" className="arena-dir-picker-icon" />
              <span className="arena-dir-picker-key">{isEn ? "Sort:" : "並び："}</span>
              <span className="arena-dir-picker-value">
                {subjects[sort]}
                <span className="arena-dir-picker-dir">
                  <DirectionArrow aria-hidden="true" className="arena-dir-picker-arrow" />
                  {directionLabel}
                </span>
              </span>
              <ChevronDown aria-hidden="true" className="arena-dir-picker-end" />
            </button>
          </div>
        </div>

        <div className="arena-dir-rarity-row">
          <span className="arena-dir-filter-label" aria-hidden="true">{isEn ? "Rarity" : "レア度"}</span>
          <div className="arena-dir-rarity-chips" role="group" aria-label={isEn ? "Rarity filter" : "レア度フィルター"}>
            <button
              type="button"
              className={`arena-tier-seg-btn ${rarityFilter === "all" ? "is-active" : ""}`}
              aria-pressed={rarityFilter === "all"}
              onClick={() => setRarityFilter("all")}
            >
              {isEn ? "All" : "すべて"}
            </button>
            {rarityOptions.map(({ id, label, count }) => (
              <button
                key={id}
                type="button"
                className={`arena-tier-seg-btn ${rarityFilter === id ? "is-active" : ""}`}
                aria-pressed={rarityFilter === id}
                onClick={() => setRarityFilter(id)}
              >
                <RarityGem id={id} />
                {label}
                <span className="arena-dir-rarity-count">{count}</span>
              </button>
            ))}
          </div>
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

      <Sheet open={pickerOpen} onOpenChange={setPickerOpen}>
        <SheetContent side="bottom" className="arena-dir-sheet">
          <SheetHeader className="arena-dir-sheet-header">
            <SheetTitle className="arena-dir-sheet-title">
              {pickerKind === "rarity" ? (isEn ? "Filter by rarity" : "レア度で絞り込む") : (isEn ? "Sort by" : "並び替え")}
            </SheetTitle>
            <SheetDescription className={pickerKind === "sort" ? "arena-dir-sheet-hint" : "sr-only"}>
              {pickerKind === "rarity"
                ? (isEn ? "Choose a rarity to show only those brawlers." : "選んだレア度のキャラだけを表示します。")
                : (isEn ? "Tap the arrow to reverse the order, then tap the item to apply." : "矢印を押すと向きが変わります。項目を押すと決定します。")}
            </SheetDescription>
          </SheetHeader>
          {pickerKind === "rarity" ? (
            <div className="arena-dir-sheet-options" role="group" aria-label={isEn ? "Rarity filter" : "レア度フィルター"}>
              <button
                type="button"
                className={`arena-dir-sheet-option is-wide ${rarityFilter === "all" ? "is-active" : ""}`}
                aria-pressed={rarityFilter === "all"}
                onClick={() => choose(() => setRarityFilter("all"))}
              >
                <RarityGem id="all" />
                <span className="arena-dir-sheet-option-label">{isEn ? "All" : "すべて"}</span>
                <span className="arena-dir-rarity-count">{entries.length}</span>
              </button>
              {rarityOptions.map(({ id, label, count }, index) => (
                <button
                  key={id}
                  type="button"
                  className={`arena-dir-sheet-option ${rarityOptions.length % 2 === 1 && index === rarityOptions.length - 1 ? "is-wide" : ""} ${rarityFilter === id ? "is-active" : ""}`}
                  aria-pressed={rarityFilter === id}
                  onClick={() => choose(() => setRarityFilter(id))}
                >
                  <RarityGem id={id} />
                  <span className="arena-dir-sheet-option-label">{label}</span>
                  <span className="arena-dir-rarity-count">{count}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="arena-dir-sort-rows">
              {sortKeys.map((key) => {
                const active = sort === key
                // Each row shows the direction it would apply: the current one when selected,
                // otherwise that item's natural direction.
                const rowDirection = active ? direction : defaultSortDirection[key]
                const rowLabel = sortDirectionLabel(key, rowDirection, locale)
                const RowArrow = rowDirection === "asc" ? ArrowUp : ArrowDown
                const flipped: SortDirection = rowDirection === "asc" ? "desc" : "asc"
                return (
                  <div key={key} className={`arena-dir-sort-row ${active ? "is-active" : ""}`}>
                    <button
                      type="button"
                      className="arena-dir-sort-row-main"
                      aria-pressed={active}
                      aria-label={isEn ? `Sort by ${subjects[key]}, ${rowLabel}` : `${subjects[key]}（${rowLabel}）で並べる`}
                      onClick={() => choose(() => pickSort(key, rowDirection))}
                    >
                      <span className="arena-dir-sort-row-label">{subjects[key]}</span>
                    </button>
                    <button
                      type="button"
                      className="arena-dir-sort-row-dir"
                      aria-label={isEn ? `Reverse ${subjects[key]} (now ${rowLabel})` : `${subjects[key]}の向きを切り替える（今は${rowLabel}）`}
                      onClick={() => pickSort(key, flipped)}
                    >
                      <RowArrow aria-hidden="true" className="arena-dir-sort-row-arrow" />
                      {rowLabel}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </SheetContent>
      </Sheet>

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
