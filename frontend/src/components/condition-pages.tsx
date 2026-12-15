"use client"

import { useState } from "react"
import Link from "@/components/document-link"
import Image from "next/image"
import { ArrowRight, MapPin, Trophy } from "lucide-react"
import type { Cohort } from "@/lib/brawler-page-data"
import { conditionBreadcrumbs, conditionLabel, defaultConditionCohort, MODE_SLUGS, type ConditionEntry, type ConditionIndex, type ConditionPageData } from "@/lib/condition-pages"
import { getModeIconUrl, translateMode } from "@/lib/translations"
import { countMapsByMode, filterMapsByMode, getMapImageUrl } from "@/lib/maps"
import { useMapCatalog } from "@/lib/use-map-catalog"
import { conditionSummary } from "@/lib/page-insights"
import { conditionFaq } from "@/lib/faq"
import { DataSummary } from "@/components/data-summary"
import { FaqSection } from "@/components/faq-section"
import { useLocale } from "@/lib/locale-context"
import { getBrawlerDisplayName } from "@/lib/brawlers"
import type { Locale } from "@/lib/i18n"

const card = "rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6"
const heading = "text-[1.5rem] sm:text-4xl leading-tight font-extrabold tracking-tight bg-gradient-to-r from-primary via-purple-400 to-cyan-400 bg-clip-text text-transparent"

function entryMapName(entry: ConditionEntry): string {
  return entry.ids.global || entry.ids.gachi || entry.label
}

function Breadcrumbs({ entry, kind, locale }: { entry?: ConditionEntry; kind: "modes" | "maps"; locale: Locale }) {
  const items = conditionBreadcrumbs(entry, kind, locale)
  return <nav aria-label={locale === "en" ? "Breadcrumb" : "パンくず"} className="flex flex-wrap gap-2 text-xs text-muted-foreground">{items.map((item, i) => <span key={item.path} className="inline-flex gap-2">
    {i > 0 && <span aria-hidden="true">/</span>}{i === items.length - 1 ? <span aria-current="page">{item.name}</span> : <Link prefetch={false} className="hover:text-primary" href={item.path}>{item.name}</Link>}
  </span>)}</nav>
}

function ModeIcons({ entry, locale }: { entry: ConditionEntry; locale: Locale }) {
  return <span className="flex flex-wrap gap-2">{entry.modeIds.map(id => <span key={id} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
    <Image src={getModeIconUrl(id)} alt="" width={20} height={20} className="w-5 h-5 object-contain" />{entry.kind === "maps" && translateMode(id, locale)}
  </span>)}</span>
}

function MapPreview({ entry, locale, prioritize = false, compact = false }: { entry: ConditionEntry; locale: Locale; prioritize?: boolean; compact?: boolean }) {
  const imageUrl = getMapImageUrl(entryMapName(entry))
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl
  const primaryMode = entry.modeIds[0]
  const label = conditionLabel(entry, locale)

  return (
    <div className={`arena-map-preview${compact ? " is-compact" : ""}`}>
      {showImage ? (
        <Image
          src={imageUrl}
          alt={locale === "en" ? `${label} map layout` : `${label}のマップ画像`}
          width={compact ? 180 : 240}
          height={compact ? 240 : 320}
          priority={prioritize}
          fetchPriority={prioritize ? "high" : undefined}
          onError={() => setFailedUrl(imageUrl)}
          className="arena-map-preview-img"
        />
      ) : (
        <div className="arena-map-preview-fallback">
          {primaryMode ? (
            <Image src={getModeIconUrl(primaryMode)} alt="" width={40} height={40} className="w-10 h-10 object-contain opacity-80" />
          ) : (
            <MapPin aria-hidden="true" className="w-8 h-8 text-cyan-400/70" />
          )}
          <span>{primaryMode ? translateMode(primaryMode, locale) : label}</span>
        </div>
      )}
    </div>
  )
}

function EntryLinks({ entries, locale, prioritizeFirst = false }: { entries: ConditionEntry[]; locale: Locale; prioritizeFirst?: boolean }) {
  const isMaps = entries.length > 0 && entries[0].kind === "maps"
  if (!isMaps) {
    return <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{entries.map(entry => <li key={entry.path}>
      <Link prefetch={false} href={entry.path} className="group flex items-center gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 hover:border-purple-500/40 hover:bg-primary/5 transition-colors h-full">
        <span className="min-w-0 space-y-1"><span className="block font-bold text-zinc-200 group-hover:text-primary">{conditionLabel(entry, locale)}</span><ModeIcons entry={entry} locale={locale} /></span><ArrowRight aria-hidden="true" className="w-4 h-4 ml-auto shrink-0 text-muted-foreground" />
      </Link>
    </li>)}</ul>
  }

  return (
    <ul className="arena-map-browse-grid">
      {entries.map((entry, idx) => (
        <li key={entry.path} className={idx >= 6 ? "arena-map-list-item-deferred" : undefined}>
          <Link prefetch={false} href={entry.path} className="arena-map-browse-card group">
            <MapPreview entry={entry} locale={locale} prioritize={prioritizeFirst && idx < 2} />
            <div className="arena-map-browse-meta">
              <div className="min-w-0 space-y-1.5">
                <span className="block font-extrabold text-sm sm:text-base text-zinc-100 group-hover:text-primary transition-colors truncate">{conditionLabel(entry, locale)}</span>
                <ModeIcons entry={entry} locale={locale} />
              </div>
              <ArrowRight aria-hidden="true" className="w-4 h-4 ml-auto shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function ConditionDirectoryView({ index, kind }: { index: ConditionIndex; kind: "modes" | "maps" }) {
  const locale = useLocale()
  const isEn = locale === "en"
  useMapCatalog()
  const [selectedMode, setSelectedMode] = useState<string>("all")

  const modeCounts = kind === "maps" ? countMapsByMode(index.maps) : {}
  const modeOptions = kind === "maps"
    ? Object.keys(MODE_SLUGS).filter(modeId => (modeCounts[modeId] || 0) > 0)
    : []
  const visibleEntries = kind === "maps" ? filterMapsByMode(index.maps, selectedMode) : index.modes

  return <div className="arena-workspace arena-conditions space-y-3.5 sm:space-y-8">
    <Breadcrumbs kind={kind} locale={locale} />
    <h1 className={heading}>
      {isEn ? (
        kind === "modes" ? "Best Brawlers by Mode" : "Best Brawlers by Map"
      ) : (
        <><span className="inline-block">{kind === "modes" ? "モード別" : "マップ別"}</span><span className="inline-block">キャラランキング</span></>
      )}
    </h1>
    <div className="flex flex-wrap gap-2.5 sm:gap-3 text-sm font-bold">
      <Link prefetch={false} href="/modes" aria-current={kind === "modes" ? "page" : undefined} className="inline-flex items-center min-h-10 sm:min-h-11 rounded-lg border border-primary/20 px-4 py-1.5 sm:py-2 text-primary hover:bg-primary/10">
        {isEn ? "All Modes" : "モード一覧"}
      </Link>
      <Link prefetch={false} href="/maps" aria-current={kind === "maps" ? "page" : undefined} className="inline-flex items-center min-h-10 sm:min-h-11 rounded-lg border border-cyan-500/20 px-4 py-1.5 sm:py-2 text-cyan-400 hover:bg-cyan-500/10">
        {isEn ? "All Maps" : "マップ一覧"}
      </Link>
    </div>
    {kind === "maps" && modeOptions.length > 0 && (
      <section aria-label={isEn ? "Filter maps by mode" : "モードでマップを絞り込む"} className="arena-dir-filterbar">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-300">{isEn ? "Filter by mode" : "モードで絞り込み"}</span>
          <span className="text-xs font-bold text-slate-300 tabular-nums">
            {isEn ? `Showing ${visibleEntries.length} / ${index.maps.length} maps` : `表示中 ${visibleEntries.length} / ${index.maps.length}マップ`}
          </span>
        </div>
        <div className="arena-tier-seg-group arena-map-mode-pills arena-hscroll-fade" role="group" aria-label={isEn ? "Mode filter" : "モードフィルター"}>
          <button
            type="button"
            className={`arena-tier-seg-btn ${selectedMode === "all" ? "is-active" : ""}`}
            aria-pressed={selectedMode === "all"}
            onClick={() => setSelectedMode("all")}
          >
            <span>{isEn ? "All" : "すべて"}</span>
            <span className="opacity-75 tabular-nums">({index.maps.length})</span>
          </button>
          {modeOptions.map(modeId => (
            <button
              key={modeId}
              type="button"
              className={`arena-tier-seg-btn ${selectedMode === modeId ? "is-active" : ""}`}
              aria-pressed={selectedMode === modeId}
              onClick={() => setSelectedMode(modeId)}
            >
              <Image src={getModeIconUrl(modeId)} alt="" width={16} height={16} className="w-4 h-4 object-contain shrink-0" />
              <span>{translateMode(modeId, locale)}</span>
              <span className="opacity-75 tabular-nums">({modeCounts[modeId]})</span>
            </button>
          ))}
        </div>
        <p role="status" aria-live="polite" className="sr-only">
          {isEn ? `${visibleEntries.length} of ${index.maps.length} maps` : `${visibleEntries.length} / ${index.maps.length}マップ`}
        </p>
      </section>
    )}
    {visibleEntries.length > 0 ? (
      <EntryLinks entries={visibleEntries} locale={locale} prioritizeFirst={kind === "maps"} />
    ) : (
      <div className="py-10 text-center space-y-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.02]">
        <p className="text-sm text-muted-foreground">{isEn ? "No maps found for the selected mode." : "選択したモードのマップが見つかりません"}</p>
        <button type="button" onClick={() => setSelectedMode("all")} className="text-sm font-bold text-primary hover:underline">
          {isEn ? "Show all maps" : "すべてのマップを表示"}
        </button>
      </div>
    )}
    {index[kind].length > 0 && (
      <section aria-labelledby="condition-directory-guide-title" className={`${card} space-y-2.5`}>
        <h2 id="condition-directory-guide-title" className="font-bold text-base sm:text-lg text-zinc-100">
          {isEn
            ? (kind === "modes" ? "How to Use Mode Rankings" : "How to Read Map Rankings")
            : (kind === "modes" ? "モード別キャラランキングの見方と活用法" : "マップ別キャラランキングの読み方と選び方")}
        </h2>
        {kind === "modes" ? (
          isEn ? (
            <>
              <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                Each Brawl Stars mode—from Gem Grab and Brawl Ball to Knockout, Bounty, Heist, and Hot Zone—rewards completely different roles and win conditions. Browse all {index.modes.length} tracked modes to compare both Global and Ranked (Mythic+) win rates and pick rates.
              </p>
              <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                Look at pick rate and sample size alongside win rate. Niche picks with high win rates and low pick rates often shine only on specific maps, while brawlers with both steady pick rates and strong win rates are safer all-around choices.
              </p>
              <nav aria-label="Mode strategy guides" className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs sm:text-sm font-bold text-primary">
                <Link prefetch={false} href="/guides/mode-strategy-gem-grab-brawl-ball" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">Gem Grab &amp; Brawl Ball Strategy</Link>
                <Link prefetch={false} href="/guides/mode-strategy-bounty-knockout-heist" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">Bounty, Knockout &amp; Heist Guide</Link>
                <Link prefetch={false} href="/guides" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">All Strategy Guides</Link>
              </nav>
            </>
          ) : (
            <>
              <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                ブロスタではエメラルドハントやブロストライカー、ノックアウト、賞金稼ぎ、強奪、ホットゾーンなど、モードごとの勝利条件によって強いキャラの役割が大きく変わります。現在集計中の{index.modes.length}モードそれぞれについて、全体とガチバトル（エリート以上）のキャラ別勝率・使用率ランキングを掲載しています。
              </p>
              <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                キャラを選ぶ際は勝率だけでなく使用率と集計件数をあわせて確認するのがポイントです。高勝率でも使用率が低いキャラは特定マップ向けの場合が多く、使用率と勝率の両方が安定しているキャラほど幅広い編成で信頼できます。まずは挑戦したいモードを開き、上位キャラの傾向と各マップの相性を確認してみてください。
              </p>
              <nav aria-label="モード攻略ガイド" className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs sm:text-sm font-bold text-primary">
                <Link prefetch={false} href="/guides/mode-strategy-gem-grab-brawl-ball" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">エメハン・サッカー立ち回り</Link>
                <Link prefetch={false} href="/guides/mode-strategy-bounty-knockout-heist" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">賞金稼ぎ・KO・強奪の攻略</Link>
                <Link prefetch={false} href="/guides" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">攻略ガイド一覧</Link>
              </nav>
            </>
          )
        ) : (
          isEn ? (
            <>
              <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                Even within the same mode, wall density, bush lanes, and mid openness drastically shift which ranges and archetypes dominate. All {index.maps.length} tracked maps include separate Global and Ranked (Mythic+) win rate and pick rate rankings—use the mode filter above to jump straight to your map.
              </p>
              <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                Wall-heavy layouts favor throwers and close-range tanks, whereas open maps let marksmen control sightlines. Every map page highlights the top 3 picks, a meta summary, and a direct shortcut into the Ranked Ban/Pick Draft Assistant.
              </p>
              <nav aria-label="Map and draft guides" className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs sm:text-sm font-bold text-primary">
                <Link prefetch={false} href="/guides/ranked-ban-pick-basics" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">Ranked Ban &amp; Pick Basics</Link>
                <Link prefetch={false} href="/guides/how-to-read-tier-and-winrate" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">How to Read Tier Lists &amp; Win Rates</Link>
                <Link prefetch={false} href="/guides" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">All Strategy Guides</Link>
              </nav>
            </>
          ) : (
            <>
              <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                同じモードでも、壁の配置・草むらの長さ・中央の開け具合によって有利な射程やロールは大きく変わります。掲載中の{index.maps.length}マップ（ステージ）ごとに、全体とガチバトル（エリート以上）のキャラ別勝率・使用率を集計しているため、上部のモードフィルターから目的のマップを素早く絞り込めます。
              </p>
              <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
                壁が多いマップではスロワーや近距離アタッカーが動きやすく、開けたマップでは長射程キャラが主導権を握りやすくなります。各マップページではおすすめTOP3や環境サマリーに加え、そのままガチバトルのBAN・ピック支援へ移動できるため、試合前の編成確認にも活用できます。
              </p>
              <nav aria-label="マップ・ドラフト攻略ガイド" className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs sm:text-sm font-bold text-primary">
                <Link prefetch={false} href="/guides/ranked-ban-pick-basics" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">ガチバトルBAN・ピック基本戦略</Link>
                <Link prefetch={false} href="/guides/how-to-read-tier-and-winrate" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">勝率・Tier表の正しい読み方</Link>
                <Link prefetch={false} href="/guides" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">攻略ガイド一覧</Link>
              </nav>
            </>
          )
        )}
      </section>
    )}
  </div>
}

export function ConditionDetailView({ data }: { data: ConditionPageData }) {
  const locale = useLocale()
  const isEn = locale === "en"
  const numberLocale = isEn ? "en-US" : "ja-JP"
  useMapCatalog()
  const defaultCohort = defaultConditionCohort(data)
  const availableCohorts = (["global", "gachi"] as const).filter(type => data.cohorts[type].rows.length > 0)
  const visibleCohorts: readonly Cohort[] = availableCohorts.length > 0 ? availableCohorts : [defaultCohort]
  const [selection, setSelection] = useState<{ path: string; cohort: Cohort } | null>(null)
  const rawSelected: Cohort = selection && selection.path === data.entry.path ? selection.cohort : defaultCohort
  const selected: Cohort = visibleCohorts.includes(rawSelected) ? rawSelected : visibleCohorts[0]
  const setSelected = (cohort: Cohort) => setSelection({ path: data.entry.path, cohort })
  const hasMapPreview = data.entry.kind === "maps" && Boolean(getMapImageUrl(entryMapName(data.entry)))
  const label = conditionLabel(data.entry, locale)
  const summary = conditionSummary(data, locale)
  const topRows = data.cohorts[selected].rows.filter(row => row.sample_sufficient).slice(0, 3)
  const gachiMode = data.entry.modeIds.find(id => id !== "soloShowdown" && id !== "duoShowdown")
  const gachiMapId = data.entry.kind === "maps" ? (data.entry.ids.gachi || data.entry.ids.global) : undefined
  const companionHref = gachiMode && gachiMapId
    ? `/companion?mode=${encodeURIComponent(gachiMode)}&map=${encodeURIComponent(gachiMapId.replace(/^gachi_/, ""))}`
    : gachiMode
      ? `/companion?mode=${encodeURIComponent(gachiMode)}`
      : "/companion"

  return <div className="arena-workspace arena-conditions space-y-4 sm:space-y-8"><Breadcrumbs entry={data.entry} kind={data.entry.kind} locale={locale} />
    <header className={hasMapPreview ? "flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-5" : "space-y-2.5"}>
      {hasMapPreview && (
        <div className="w-full sm:w-44 shrink-0">
          <MapPreview entry={data.entry} locale={locale} prioritize compact />
        </div>
      )}
      <div className="space-y-2 min-w-0 flex-1">
        <h1 className={`${heading} flex items-center gap-2.5 sm:gap-3`}>
          {data.entry.kind === "modes" && data.entry.modeIds[0] && <Image src={getModeIconUrl(data.entry.modeIds[0])} alt="" width={40} height={40} className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0 drop-shadow-md" />}
          {isEn ? (
            <span>Best Brawlers for {label}</span>
          ) : (
            <span><span className="inline-block">{label}の</span><span className="inline-block">最強キャラランキング</span></span>
          )}
        </h1>
        {data.entry.kind === "maps" && <ModeIcons entry={data.entry} locale={locale} />}
        {gachiMode && (
          <div className="pt-1">
            <Link href={companionHref} rel={companionHref.includes("?") ? "nofollow" : undefined} className="inline-flex items-center gap-1.5 min-h-10 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs sm:text-sm font-bold text-emerald-300 hover:bg-emerald-500/20 hover:border-emerald-400/60 transition-colors">
              <span>
                {isEn
                  ? (data.entry.kind === "maps" ? "Open Draft Assistant for This Map" : "Open Ranked Draft Assistant")
                  : (data.entry.kind === "maps" ? "このマップでBAN・ピック提案を使う" : "ガチバトルのBAN・ピック提案を使う")}
              </span>
              <ArrowRight aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>
        )}
      </div>
    </header>
    {topRows.length > 0 && (
      <section aria-labelledby="condition-top3-title" className="space-y-2.5">
        <h2 id="condition-top3-title" className="font-bold text-base sm:text-lg flex items-center gap-2">
          <Trophy aria-hidden="true" className="w-5 h-5 text-yellow-500 shrink-0" />
          <span>
            {isEn
              ? `Top ${topRows.length} Recommended Brawlers (${selected === "global" ? "Global" : "Ranked"})`
              : `おすすめ最強キャラ TOP${topRows.length}（${selected === "global" ? "全体" : "ガチバトル"}）`}
          </span>
        </h2>
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {topRows.map((row, idx) => (
            <li key={row.slug}>
              <Link prefetch={false} href={`/brawlers/${row.slug}`} className="group flex items-center gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3 sm:p-3.5 hover:border-primary/50 hover:bg-primary/5 transition-colors">
                <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black tabular-nums ${idx === 0 ? "bg-amber-500/20 text-amber-300 border border-amber-400/40" : idx === 1 ? "bg-slate-400/15 text-slate-200 border border-slate-400/30" : "bg-orange-500/15 text-orange-300 border border-orange-400/30"}`}>
                  {isEn ? `#${idx + 1}` : `${idx + 1}位`}
                </span>
                {row.imageUrl && <Image src={row.imageUrl} alt="" width={44} height={44} className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-primary/25 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <span className="block font-extrabold text-sm text-zinc-100 group-hover:text-primary truncate">{isEn ? getBrawlerDisplayName(row.name, "en") : row.nameJa}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {isEn ? "WR " : "勝率 "}<strong className={row.win_rate >= 50 ? "text-green-400" : "text-orange-400"}>{row.win_rate.toFixed(1)}%</strong> · {isEn ? "Pick " : "使用率 "}{row.use_rate.toFixed(2)}%
                  </span>
                </div>
                <ArrowRight aria-hidden="true" className="w-4 h-4 shrink-0 text-muted-foreground group-hover:text-primary" />
              </Link>
            </li>
          ))}
        </ol>
      </section>
    )}
    {visibleCohorts.length > 1 && (
      <div role="tablist" aria-label={isEn ? "Dataset cohort" : "集計対象"} className="grid grid-cols-2 gap-1.5 max-w-[600px] mx-auto rounded-xl bg-card/80 border border-border/50 p-1.5">
        {visibleCohorts.map(type => <button key={type} type="button" role="tab" id={`${type}-tab`} aria-selected={selected === type} aria-controls={`${type}-panel`} tabIndex={selected === type ? 0 : -1} onClick={() => setSelected(type)}
          onKeyDown={event => { if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return; event.preventDefault(); const next = event.key === "Home" ? "global" : event.key === "End" ? "gachi" : selected === "global" ? "gachi" : "global"; setSelected(next); document.getElementById(`${next}-tab`)?.focus() }}
          className={`min-h-11 rounded-lg px-2 py-2.5 text-sm font-bold leading-snug transition-colors ${selected === type ? "bg-secondary/60 text-foreground" : "text-muted-foreground hover:bg-secondary/30"}`}>
          {isEn
            ? (type === "global" ? "Global" : "Ranked (Mythic+)")
            : (type === "global" ? "全体" : "ガチバトル（エリート以上）")}
        </button>)}
      </div>
    )}
    {visibleCohorts.map(type => <section key={type} role={visibleCohorts.length > 1 ? "tabpanel" : undefined} id={`${type}-panel`} aria-labelledby={visibleCohorts.length > 1 ? `${type}-tab` : `${type}-panel-title`} hidden={visibleCohorts.length > 1 && selected !== type} className={card}>
      <h2 id={visibleCohorts.length === 1 ? `${type}-panel-title` : undefined} className="flex items-center gap-2 font-bold text-lg">
        <Trophy aria-hidden="true" className="w-5 h-5 text-yellow-500" />
        {isEn
          ? `Best Brawlers & Win Rates${visibleCohorts.length === 1 ? ` (${type === "global" ? "Global" : "Ranked · Mythic+"})` : ""}`
          : `最強キャラ・勝率${visibleCohorts.length === 1 ? `（${type === "global" ? "全体" : "ガチバトル・エリート以上"}）` : ""}`}
      </h2>
      {data.cohorts[type].updatedAt && (
        <p className="text-xs text-muted-foreground mt-2">
          {isEn ? (
            <>Last updated: <time dateTime={data.cohorts[type].updatedAt!}>{new Date(data.cohorts[type].updatedAt!).toLocaleString("en-US", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" })} UTC</time></>
          ) : (
            <>最終更新：<time dateTime={data.cohorts[type].updatedAt!}>{new Date(data.cohorts[type].updatedAt!).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}（日本時間）</time></>
          )}
        </p>
      )}
      {data.cohorts[type].rows.length ? <div tabIndex={0} role="region" aria-label={isEn ? `${label} brawler win rate rankings` : `${label}の最強キャラ・勝率ランキング`} className="arena-table-wrap is-sticky-brawler arena-hscroll-fade mt-3"><table className="w-full text-sm"><thead><tr className="text-xs text-muted-foreground border-b border-border/50">
        {(isEn ? ["Rank", "Brawler", "Win Rate", "Pick Rate", "Matches"] : ["順位", "キャラ", "勝率", "使用率", "集計件数"]).map((name, i) => <th key={name} scope="col" className={`py-3 px-2 font-medium whitespace-nowrap ${i < 2 ? "text-left" : "text-right"}`}>{name}</th>)}
      </tr></thead><tbody>{data.cohorts[type].rows.map((row, i) => <tr key={row.slug} className="border-b border-border/30 last:border-0 hover:bg-primary/5">
        <td className="py-3 px-2 font-black text-primary tabular-nums">{row.sample_sufficient ? i + 1 : "—"}</td>
        <th scope="row" className="py-2 sm:py-3 px-2 text-left"><Link prefetch={false} href={`/brawlers/${row.slug}`} className="inline-flex items-center min-h-10 sm:min-h-0 gap-2 font-bold hover:text-primary whitespace-nowrap">{row.imageUrl && <Image src={row.imageUrl} alt="" width={32} height={32} loading="lazy" className="w-8 h-8 rounded-lg border border-primary/20" />}{isEn ? getBrawlerDisplayName(row.name, "en") : row.nameJa}</Link></th>
        <td className={`py-3 px-2 text-right font-black tabular-nums ${row.win_rate >= 50 ? "text-green-500" : "text-orange-500"}`}>{row.win_rate.toFixed(1)}%{!row.sample_sufficient && <span className="block text-[10px] font-normal text-muted-foreground whitespace-nowrap">{isEn ? "Low sample" : "データ不足"}</span>}</td>
        <td className="py-3 px-2 text-right tabular-nums whitespace-nowrap">{row.use_rate.toFixed(2)}%</td><td className="py-3 px-2 text-right tabular-nums text-muted-foreground">{row.total_matches.toLocaleString(numberLocale)}</td>
      </tr>)}</tbody></table></div> : <p className="py-6 text-sm text-muted-foreground">{isEn ? "Insufficient data" : "データ不足"}</p>}
    </section>)}
    {summary && (
      <section aria-labelledby="condition-summary-title" className={`${card} space-y-2`}>
        <h2 id="condition-summary-title" className="font-bold text-base sm:text-lg text-zinc-100">{isEn ? `${label} Meta Summary` : `${label}の環境サマリー`}</h2>
        <DataSummary summary={summary} />
      </section>
    )}
    {data.related.length > 0 && <section className="space-y-3"><h2 className="font-bold text-lg flex items-center gap-2"><MapPin aria-hidden="true" className="w-5 h-5 text-cyan-400" />{isEn ? (data.entry.kind === "modes" ? "Rankings by Map" : "Rankings by Mode") : (data.entry.kind === "modes" ? "マップ別ランキング" : "モード別ランキング")}</h2><EntryLinks entries={data.related} locale={locale} /></section>}
    <nav aria-label={isEn ? "Related tools" : "関連ツール"} className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold text-primary">
      <Link href="/tier" className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:underline">{isEn ? "Brawler Tier List" : "最強キャラランキング（Tier表）"}</Link>
      <Link href="/companion" className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:underline">{isEn ? "Ban & Pick Draft Assistant" : "BAN・ピックツール"}</Link>
    </nav>
    <FaqSection id="faq-condition" items={conditionFaq(data, locale)} />
  </div>
}
