"use client"

import { useState } from "react"
import Link from "@/components/document-link"
import Image from "next/image"
import { getModeIconUrl, translateMap, translateMode } from "@/lib/translations"
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  Compass,
  FileText,
  HelpCircle,
  Layers,
  MapPin,
  ShieldAlert,
  Swords,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react"
import type { BrawlerPageData, Cohort, CohortData, ConditionRow, PairRow } from "@/lib/brawler-page-data"
import { getBrawlerEditorial } from "@/lib/brawler-editorial"
import { conditionPath, MODE_SLUGS } from "@/lib/condition-pages"
import DocumentLink from "@/components/document-link"
import { brawlerSummary } from "@/lib/page-insights"
import { brawlerFaq } from "@/lib/faq"
import { DataSummary } from "@/components/data-summary"
import { FaqSection } from "@/components/faq-section"
import { useLocale } from "@/lib/locale-context"
import type { Locale } from "@/lib/i18n"
import { BRAWLER_MAP, getBrawlerInfo } from "@/lib/brawlers"
import { brawlerSlug } from "@/lib/brawler-paths"
import { jstDate } from "@/lib/dates"

const count = (value: number, locale: Locale = "ja") => value.toLocaleString(locale === "en" ? "en-US" : "ja-JP")
const percent = (value: number) => `${value.toFixed(1)}%`
const winColor = (value: number) => (value >= 55 ? "text-emerald-400" : value >= 50 ? "text-sky-300" : "text-rose-400")
const winBarTone = (value: number) => (value >= 55 ? "is-high" : value >= 50 ? "is-mid" : "is-low")
const tierColors: Record<string, string> = {
  "S+": "from-purple-600 to-fuchsia-500",
  S: "from-pink-500 to-rose-500",
  "A+": "from-red-500 to-amber-500",
  A: "from-orange-500 to-yellow-500",
  B: "from-yellow-500 to-lime-500",
  C: "from-blue-500 to-cyan-500",
  D: "from-slate-500 to-gray-500",
  "N/A": "from-zinc-500 to-stone-500",
}
const pairStyles = {
  favorable: { image: "border-emerald-400/35", value: "text-emerald-400" },
  unfavorable: { image: "border-rose-400/35", value: "text-rose-400" },
  allies: { image: "border-purple-400/40", value: "text-purple-300" },
} as const

function relatedBrawlerDisplayName(row: { slug: string; nameJa: string }, locale: Locale): string {
  if (locale === "ja") return row.nameJa
  for (const [key, entry] of Object.entries(BRAWLER_MAP)) {
    if (brawlerSlug(key) === row.slug) return entry.en || getBrawlerInfo(key, "en").name
  }
  return getBrawlerInfo(row.slug, "en").name
}

function ConditionTable({
  rows,
  kind,
  eager,
  locale,
}: {
  rows: ConditionRow[]
  kind: "モード" | "マップ"
  eager: boolean
  locale: Locale
}) {
  const isEn = locale === "en"
  const isMode = kind === "モード"
  const kindLabel = isEn ? (isMode ? "Mode" : "Map") : kind

  if (!rows.length) return <p className="text-sm text-muted-foreground py-4">{isEn ? "Low sample" : "データ不足"}</p>
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={isEn ? `Win rate by ${isMode ? "mode" : "map"}` : `${kind}別の勝率テーブル`}
      className="arena-table-wrap"
    >
      <table className="arena-brawler-table">
        <thead>
          <tr className="text-[#8496ba] border-b border-white/10 text-[11px]">
            <th scope="col" className="text-left py-2 pr-2 font-bold">
              {kindLabel}
            </th>
            <th scope="col" className="text-right px-2 py-2 font-bold whitespace-nowrap">
              {isEn ? "Win Bar" : "勝率バー"}
            </th>
            <th scope="col" className="text-right px-2 py-2 font-bold whitespace-nowrap">
              {isEn ? "Win Rate" : "勝率"}
            </th>
            <th scope="col" className="text-right py-2 pl-2 font-bold whitespace-nowrap">
              {isEn ? "Matches" : "件数"}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const barWidth = `${Math.max(0, Math.min(100, row.win_rate)).toFixed(1)}%`
            const linkHref =
              isMode || (row.linkable !== false && row.modeIds?.some(mode => MODE_SLUGS[mode]))
                ? conditionPath(isMode ? "modes" : "maps", row.id)
                : null
            const rowLabel = isEn ? (isMode ? translateMode(row.id, "en") : translateMap(row.id, "en")) : row.label
            return (
              <tr key={row.id} className="border-b border-white/[0.06] last:border-0 hover:bg-white/[0.035] transition-colors">
                <th scope="row" className="text-left py-2.5 pr-2 font-extrabold text-zinc-100">
                  <span className="flex items-center gap-2 min-w-0">
                    {isMode && (
                      <Image
                        src={getModeIconUrl(row.id)}
                        alt=""
                        width={24}
                        height={24}
                        loading={eager ? "eager" : undefined}
                        className="w-6 h-6 object-contain shrink-0 drop-shadow-md"
                      />
                    )}
                    {linkHref ? (
                      <DocumentLink
                        href={linkHref}
                        className="inline-flex items-center min-h-8 sm:min-h-0 hover:text-primary hover:underline truncate"
                      >
                        {rowLabel}
                      </DocumentLink>
                    ) : (
                      <span className="truncate">{rowLabel}</span>
                    )}
                  </span>
                  {!isMode && (
                    <span className="flex flex-wrap gap-x-2.5 gap-y-0.5 mt-0.5 text-[11px] font-semibold text-[#8496ba]">
                      {row.modeIds?.length ? (
                        row.modeIds.map(mode => {
                          const iconUrl = getModeIconUrl(mode, false)
                          return (
                            <span key={mode} className="inline-flex items-center gap-1">
                              {iconUrl ? (
                                <Image
                                  src={iconUrl}
                                  alt=""
                                  width={14}
                                  height={14}
                                  loading={eager ? "eager" : undefined}
                                  className="w-3.5 h-3.5 object-contain shrink-0"
                                />
                              ) : (
                                <MapPin aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                              )}
                              {translateMode(mode, locale)}
                            </span>
                          )
                        })
                      ) : (
                        <span>{isEn ? "Unknown mode" : "モード不明"}</span>
                      )}
                    </span>
                  )}
                </th>
                <td className="text-right px-2 py-2.5 whitespace-nowrap">
                  <span className="arena-brawler-wrbar" aria-hidden="true">
                    <span
                      className={`arena-brawler-wrbar-fill ${winBarTone(row.win_rate)} block h-full`}
                      style={{ width: barWidth }}
                    />
                  </span>
                </td>
                <td className={`text-right px-2 py-2.5 font-black tabular-nums whitespace-nowrap ${winColor(row.win_rate)}`}>
                  {percent(row.win_rate)}
                  {!row.sample_sufficient && (
                    <span className="block text-[10px] font-normal text-[#8496ba]">
                      {isEn ? "Low sample" : "データ不足"}
                    </span>
                  )}
                </td>
                <td className="text-right py-2.5 pl-2 text-xs font-semibold text-[#8496ba] tabular-nums whitespace-nowrap">
                  {count(row.total_matches, locale)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function PairList({
  rows,
  tone,
  eager,
  locale,
}: {
  rows: PairRow[]
  tone: keyof typeof pairStyles
  eager: boolean
  locale: Locale
}) {
  const isEn = locale === "en"
  if (!rows.length) return <p className="text-sm text-muted-foreground py-4">{isEn ? "Low sample" : "データ不足"}</p>
  const style = pairStyles[tone]
  return (
    <ul className="space-y-1.5 list-none p-0 m-0">
      {rows.map(row => {
        const displayName = isEn ? getBrawlerInfo(row.name, "en").name : row.nameJa
        return (
          <li key={row.slug}>
            <Link prefetch={false} href={`/brawlers/${row.slug}`} className="arena-brawler-pair-row group">
              <span className="flex items-center gap-2.5 min-w-0">
                {row.imageUrl && (
                  <Image
                    src={row.imageUrl}
                    alt=""
                    width={32}
                    height={32}
                    loading={eager ? "eager" : undefined}
                    className={`w-8 h-8 rounded-lg border object-cover shrink-0 transition-transform group-hover:scale-105 ${style.image}`}
                  />
                )}
                <span className="text-[13.5px] font-extrabold text-zinc-100 group-hover:text-[#ffe359] truncate">
                  {displayName}
                </span>
              </span>
              <span className="text-right shrink-0 flex flex-col items-end justify-center leading-tight">
                <span className={`text-sm font-black tabular-nums ${style.value}`}>{percent(row.win_rate)}</span>
                <span className="mt-0.5 inline-flex items-center text-[11px] font-semibold text-[#8496ba] tabular-nums whitespace-nowrap">
                  {isEn ? `${count(row.matches, "en")} matches` : `${count(row.matches, "ja")}件`}
                  {row.lift !== undefined && <span className="arena-brawler-lift">+{row.lift.toFixed(1)}pt</span>}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function StatsPanel({
  data,
  cohort,
  isActive,
  visibleCohorts,
  onSelectCohort,
  locale,
}: {
  data: CohortData
  cohort: Cohort
  isActive: boolean
  visibleCohorts: readonly Cohort[]
  onSelectCohort: (next: Cohort) => void
  locale: Locale
}) {
  const isEn = locale === "en"
  const stats = data.stats
  if (!stats) {
    return (
      <p className="text-muted-foreground py-8 text-center">
        {isEn ? "No match data available for this filter yet." : "この条件のデータはまだありません。"}
      </p>
    )
  }

  const cohortLabel = isEn
    ? cohort === "global"
      ? "All Matches"
      : "Ranked (Mythic+)"
    : cohort === "global"
      ? "全体データ"
      : "ガチバトル（エリート以上）"
  const hasModes = data.modes.length > 0
  const hasMaps = data.maps.length > 0

  const sufficientModes = data.modes.filter(mode => mode.sample_sufficient)
  const rankableModes = sufficientModes.length > 0 ? sufficientModes : data.modes
  const bestMode =
    rankableModes.length > 0
      ? rankableModes.reduce((best, row) => (row.win_rate > best.win_rate ? row : best), rankableModes[0])
      : null
  const cautionMode =
    rankableModes.length > 1
      ? rankableModes.reduce((worst, row) => (row.win_rate < worst.win_rate ? row : worst), rankableModes[0])
      : null
  const showCautionMode = Boolean(cautionMode && bestMode && cautionMode.id !== bestMode.id)

  const pairCards = [
    {
      key: "favorable" as const,
      title: isEn ? "Favorable Matchups" : "有利な敵キャラ",
      hint: isEn ? "Matchup WR" : "対面勝率",
      rows: data.favorable,
      cardTone: "is-good",
      headingClass: "text-emerald-400",
      Icon: TrendingUp,
    },
    {
      key: "unfavorable" as const,
      title: isEn ? "Hard Counters" : "不利な敵キャラ",
      hint: isEn ? "Counter Picks" : "対策候補",
      rows: data.unfavorable,
      cardTone: "is-bad",
      headingClass: "text-rose-400",
      Icon: TrendingDown,
    },
    {
      key: "allies" as const,
      title: isEn ? "Best Synergies" : "相性のよい味方",
      hint: isEn ? "WR & Synergy" : "勝率・相性補正",
      rows: data.allies,
      cardTone: "is-ally",
      headingClass: "text-purple-300",
      Icon: Users,
    },
  ].filter(card => card.rows.length > 0)

  const matchupColsClass =
    pairCards.length === 3 ? "cols-3" : pairCards.length === 2 ? "cols-2" : "cols-1"

  const matchupScopeEn = cohort === "global" ? "All 3v3 Matches" : "Ranked (Mythic+)"
  const updatedEn = jstDate(data.updatedAt, "en")?.long ?? data.updatedLabel

  return (
    <div className="space-y-4">
      <div className="arena-brawler-scope-bar">
        <div className="inline-flex items-center gap-2 min-w-0 tabular-nums">
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full shrink-0 ${
              cohort === "gachi"
                ? "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.75)]"
                : "bg-[#ffce00] shadow-[0_0_10px_rgba(255,206,0,0.75)]"
            }`}
          />
          <span>
            {isEn
              ? `Showing: ${cohortLabel} (Last ${data.windowDays} days · ${count(stats.total_matches, "en")} matches)`
              : `表示中：${cohortLabel}（直近${data.windowDays}日 · ${count(stats.total_matches, "ja")}件）`}
          </span>
        </div>
        {visibleCohorts.length > 1 && (
          <div className="arena-brawler-mini-seg" role="group" aria-label={isEn ? "Quick switch dataset" : "集計対象クイック切替"}>
            {visibleCohorts.map(type => (
              <button
                key={type}
                type="button"
                aria-pressed={cohort === type}
                onClick={() => onSelectCohort(type)}
              >
                {type === "global" ? (isEn ? "All" : "全体") : isEn ? "Ranked" : "ガチバトル"}
              </button>
            ))}
          </div>
        )}
      </div>

      {(hasModes || hasMaps) && (
        <div className={`arena-brawler-data-grid${hasModes && hasMaps ? "" : " is-single"}`}>
          {hasModes && (
            <section className="arena-brawler-panel">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="inline-grid place-items-center w-8 h-8 rounded-lg bg-purple-500/15 border border-purple-400/35 text-purple-300 shrink-0"
                  aria-hidden="true"
                >
                  <BarChart3 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-extrabold text-base text-zinc-100 leading-snug">
                    {isEn ? "Win Rate by Mode" : "モード別の勝率"}
                  </h2>
                  <p className="text-xs font-semibold text-[#8496ba]">
                    {isEn ? `${data.modes.length} modes · Sorted by matches` : `全${data.modes.length}ルール・試合数順に表示`}
                  </p>
                </div>
              </div>
              <ConditionTable rows={data.modes} kind="モード" eager={isActive} locale={locale} />
            </section>
          )}

          {hasMaps && (
            <section className="arena-brawler-panel">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="inline-grid place-items-center w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-400 shrink-0"
                  aria-hidden="true"
                >
                  <MapPin className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-extrabold text-base text-zinc-100 leading-snug">
                    {isEn ? "Best Maps" : "おすすめマップ"}
                  </h2>
                  <p className="text-xs font-semibold text-[#8496ba]">
                    {isEn
                      ? "Qualified maps ranked by lower confidence bound of win rate."
                      : "十分なデータがあるマップを、勝率の信頼区間の下限順に表示。"}
                  </p>
                </div>
              </div>
              <ConditionTable rows={data.maps} kind="マップ" eager={isActive} locale={locale} />
              {bestMode && (
                <div className="arena-brawler-rule-summary tabular-nums">
                  <div className="arena-brawler-rule-pill is-best flex items-center gap-2.5 min-w-0">
                    <Image
                      src={getModeIconUrl(bestMode.id)}
                      alt=""
                      width={22}
                      height={22}
                      loading={isActive ? "eager" : undefined}
                      className="w-[22px] h-[22px] object-contain shrink-0"
                    />
                    <div className="min-w-0 flex flex-col">
                      <span className="text-[10.5px] font-extrabold text-[#8496ba]">
                        {isEn ? "Best Mode" : "得意ルール"}
                      </span>
                      <span className="text-xs sm:text-[13px] font-extrabold text-zinc-100 truncate">
                        {isEn ? translateMode(bestMode.id, "en") : bestMode.label}{" "}
                        <strong className={winColor(bestMode.win_rate)}>{percent(bestMode.win_rate)}</strong>
                      </span>
                    </div>
                  </div>
                  {showCautionMode && cautionMode && (
                    <div className="arena-brawler-rule-pill is-caution flex items-center gap-2.5 min-w-0">
                      <Image
                        src={getModeIconUrl(cautionMode.id)}
                        alt=""
                        width={22}
                        height={22}
                        loading={isActive ? "eager" : undefined}
                        className="w-[22px] h-[22px] object-contain shrink-0"
                      />
                      <div className="min-w-0 flex flex-col">
                        <span className="text-[10.5px] font-extrabold text-[#8496ba]">
                          {isEn ? "Tough Mode" : "注意ルール"}
                        </span>
                        <span className="text-xs sm:text-[13px] font-extrabold text-zinc-100 truncate">
                          {isEn ? translateMode(cautionMode.id, "en") : cautionMode.label}{" "}
                          <strong className={winColor(cautionMode.win_rate)}>{percent(cautionMode.win_rate)}</strong>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {pairCards.length > 0 && (
        <div id={isActive ? "brawler-matchups" : undefined} className={`arena-brawler-matchup-grid ${matchupColsClass}`}>
          {pairCards.map(({ key, title, hint, rows, cardTone, headingClass, Icon }) => (
            <section key={key} className={`arena-brawler-matchup-card ${cardTone}`}>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                <h2 className={`font-extrabold text-sm flex items-center gap-1.5 ${headingClass}`}>
                  <Icon aria-hidden="true" className="w-4 h-4 shrink-0" />
                  {title}
                </h2>
                <span className="text-[10.5px] font-bold text-[#8496ba] shrink-0">{hint}</span>
              </div>
              <PairList rows={rows} tone={key} eager={isActive} locale={locale} />
            </section>
          ))}
        </div>
      )}

      <p className="arena-brawler-meta-foot tabular-nums">
        {isEn ? (
          <>
            {pairCards.length > 0 && <>Matchups: adjusted win rate in {matchupScopeEn} (15+ matches) · </>}
            Window: Last {data.windowDays} days · Updated:{" "}
            {data.updatedAt ? <time dateTime={data.updatedAt}>{updatedEn}</time> : updatedEn} (UTC)
          </>
        ) : (
          <>
            {pairCards.length > 0 && <>相性：{data.matchupScope}の補正勝率（対戦15件以上） · </>}
            集計：直近{data.windowDays}日 · 更新：
            {data.updatedAt ? <time dateTime={data.updatedAt}>{data.updatedLabel}</time> : data.updatedLabel}（日本時間）
          </>
        )}
      </p>
    </div>
  )
}

export default function BrawlerDetailView({ data }: { data: BrawlerPageData }) {
  const locale = useLocale()
  const isEn = locale === "en"
  const displayName = isEn ? getBrawlerInfo(data.name, "en").name : data.nameJa
  const availableCohorts = (["global", "gachi"] as const).filter(type => Boolean(data.cohorts[type].stats))
  const visibleCohorts: readonly Cohort[] = availableCohorts.length > 0 ? availableCohorts : ["global"]
  const [selected, setSelected] = useState<Cohort>(visibleCohorts[0])
  const activeCohort: Cohort = visibleCohorts.includes(selected) ? selected : visibleCohorts[0]
  const activeCohortData = data.cohorts[activeCohort]
  const activeStats = activeCohortData.stats
  const editorial = getBrawlerEditorial(data.slug, locale)
  const summary = brawlerSummary(data, locale)
  const hasAnyPairs =
    activeCohortData.favorable.length > 0 || activeCohortData.unfavorable.length > 0 || activeCohortData.allies.length > 0
  const hasRelated = Boolean(data.relatedBrawlers && data.relatedBrawlers.length > 0)

  return (
    <div className="arena-workspace arena-detail max-w-7xl mx-auto space-y-4 sm:space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <nav aria-label={isEn ? "Breadcrumb" : "パンくず"} className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-primary transition-colors">
          {isEn ? "Home" : "ホーム"}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/brawlers" className="hover:text-primary transition-colors">
          {isEn ? "Brawlers" : "キャラ一覧"}
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-semibold text-zinc-200">
          {displayName}
        </span>
      </nav>

      <header className="flex items-center gap-3.5 sm:gap-6">
        {data.imageUrl && (
          <Image
            src={data.imageUrl}
            alt={displayName}
            width={80}
            height={80}
            priority
            className="w-14 h-14 sm:w-20 sm:h-20 rounded-xl border-4 border-background ring-2 ring-primary/20 bg-primary/10 shadow-xl shrink-0"
          />
        )}
        <div className="min-w-0">
          <p className="text-xs font-bold text-muted-foreground mb-0.5 sm:mb-1">
            {isEn ? "Brawl Stars Brawler Guide" : "ブロスタ キャラ分析"}
          </p>
          <h1 className="text-[1.5rem] sm:text-4xl leading-tight font-extrabold tracking-tight bg-gradient-to-r from-primary via-purple-400 to-cyan-400 bg-clip-text text-transparent">
            {isEn ? (
              <>
                <span className="inline-block">{displayName}</span>{" "}
                <span className="inline-block">Tier, Win Rate &amp; Counters</span>
              </>
            ) : (
              <>
                <span className="inline-block">{data.nameJa}の</span>
                <span className="inline-block">評価・勝率・対策</span>
              </>
            )}
          </h1>
        </div>
      </header>

      {visibleCohorts.length > 1 && (
        <div
          role="tablist"
          aria-label={isEn ? "Dataset" : "集計対象"}
          className="grid grid-cols-2 gap-1.5 max-w-[600px] mx-auto rounded-xl bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm p-1.5"
        >
          {visibleCohorts.map(type => (
            <button
              key={type}
              type="button"
              role="tab"
              id={`${type}-tab`}
              aria-selected={activeCohort === type}
              aria-controls={`${type}-panel`}
              tabIndex={activeCohort === type ? 0 : -1}
              onClick={() => setSelected(type)}
              onKeyDown={event => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return
                event.preventDefault()
                const next =
                  event.key === "Home"
                    ? "global"
                    : event.key === "End"
                      ? "gachi"
                      : activeCohort === "global"
                        ? "gachi"
                        : "global"
                setSelected(next)
                document.getElementById(`${next}-tab`)?.focus()
              }}
              className={`flex flex-wrap justify-center items-center gap-x-2 gap-y-0.5 rounded-lg min-h-11 px-2 sm:px-4 py-2.5 text-sm sm:text-base font-bold transition-all focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                activeCohort === type
                  ? "bg-secondary/60 text-foreground shadow-sm border border-border/30"
                  : "border border-transparent text-muted-foreground hover:bg-secondary/30 hover:text-foreground"
              }`}
            >
              {type === "global" ? (
                isEn ? "All Matches" : "全体"
              ) : (
                <>
                  <Trophy aria-hidden="true" className="w-4 h-4 shrink-0" />
                  <span>{isEn ? "Ranked" : "ガチバトル"}</span>
                  <span className="text-[10px] sm:text-xs">{isEn ? "(Mythic+)" : "（エリート以上）"}</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}

      {activeStats ? (
        <div className="space-y-2.5">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-purple-500/10 border border-purple-500/20 p-3 sm:p-4 text-center shadow-inner">
              <dt className="flex justify-center items-center gap-1.5 text-xs text-muted-foreground mb-2">
                <Trophy aria-hidden="true" className="w-4 h-4 text-yellow-500" />
                {isEn ? "Tier / Rank" : "Tier / 順位"}
              </dt>
              <dd className="flex flex-wrap justify-center items-center gap-2 font-black tabular-nums">
                {activeStats.sample_sufficient ? (
                  <>
                    <span
                      className={`rounded-lg bg-gradient-to-br px-2.5 py-1 text-xl sm:text-2xl text-white shadow-sm ${tierColors[activeCohortData.tier] || tierColors["N/A"]}`}
                    >
                      {activeCohortData.tier}
                    </span>
                    <span className="text-sm text-zinc-300">
                      {isEn ? `/ #${activeStats.rank_position ?? "—"}` : `/ ${activeStats.rank_position ?? "—"}位`}
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-muted-foreground">{isEn ? "Low sample" : "データ不足"}</span>
                )}
              </dd>
            </div>

            <div className="rounded-xl bg-secondary/20 p-3 sm:p-4 text-center shadow-inner">
              <dt className="flex justify-center items-center gap-1.5 text-xs text-muted-foreground mb-2">
                <TrendingUp aria-hidden="true" className={`w-4 h-4 ${winColor(activeStats.win_rate)}`} />
                {isEn ? "Win Rate" : "勝率"}
              </dt>
              <dd className={`text-xl sm:text-3xl font-black tabular-nums ${winColor(activeStats.win_rate)}`}>
                {percent(activeStats.win_rate)}
              </dd>
            </div>

            <div className="rounded-xl bg-secondary/20 p-3 sm:p-4 text-center shadow-inner">
              <dt className="flex justify-center items-center gap-1.5 text-xs text-muted-foreground mb-2">
                <Users aria-hidden="true" className="w-4 h-4 text-primary" />
                {isEn ? "Pick Rate" : "使用率"}
              </dt>
              <dd className="text-xl sm:text-3xl font-black tabular-nums text-primary">
                {activeStats.use_rate.toFixed(2)}%
              </dd>
            </div>

            <div className="rounded-xl bg-secondary/20 p-3 sm:p-4 text-center shadow-inner">
              <dt className="flex justify-center items-center gap-1.5 text-xs text-muted-foreground mb-2">
                <Swords aria-hidden="true" className="w-4 h-4 text-cyan-400" />
                {isEn ? "Matches" : "集計件数"}
              </dt>
              <dd className="text-xl sm:text-3xl font-black tabular-nums">{count(activeStats.total_matches, locale)}</dd>
            </div>
          </dl>
          {activeStats.confidence_interval && (
            <p className="text-xs text-muted-foreground">
              {isEn
                ? `95% win rate confidence interval: ${percent(activeStats.confidence_interval[0])}–${percent(activeStats.confidence_interval[1])}`
                : `勝率の95%信頼区間：${percent(activeStats.confidence_interval[0])}〜${percent(activeStats.confidence_interval[1])}`}
            </p>
          )}
        </div>
      ) : (
        <p className="text-muted-foreground py-6 text-center">
          {isEn ? "No match data available for this filter yet." : "この条件のデータはまだありません。"}
        </p>
      )}

      <nav aria-label={isEn ? "On this page" : "ページ内目次"} className="arena-brawler-jumpbar">
        <span className="text-[11px] font-extrabold tracking-wider text-[#8496ba] pr-1 shrink-0">
          {isEn ? "Jump to" : "目次"}
        </span>
        {editorial && (
          <a href="#brawler-editorial-title" className="arena-brawler-jump-chip">
            <BookOpen aria-hidden="true" className="w-3.5 h-3.5 shrink-0 opacity-85" />
            {isEn ? "Guide & Counters" : "立ち回り・対策"}
          </a>
        )}
        <a href="#brawler-data" className="arena-brawler-jump-chip">
          <BarChart3 aria-hidden="true" className="w-3.5 h-3.5 shrink-0 opacity-85" />
          {isEn ? "Modes & Maps" : "モード・マップ"}
        </a>
        {hasAnyPairs && (
          <a href="#brawler-matchups" className="arena-brawler-jump-chip">
            <Users aria-hidden="true" className="w-3.5 h-3.5 shrink-0 opacity-85" />
            {isEn ? "Matchups & Synergies" : "有利・不利・相性"}
          </a>
        )}
        <a href="#brawler-bottom" className="arena-brawler-jump-chip">
          <HelpCircle aria-hidden="true" className="w-3.5 h-3.5 shrink-0 opacity-85" />
          {isEn ? "Summary & FAQ" : "評価・FAQ"}
        </a>
      </nav>

      {editorial && (
        <section aria-labelledby="brawler-editorial-title" className="arena-brawler-panel arena-brawler-guide">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="inline-grid place-items-center w-8 h-8 rounded-lg bg-[#ffce00]/15 border border-[#ffce00]/35 text-[#ffce00] shrink-0"
                aria-hidden="true"
              >
                <BookOpen className="w-4 h-4" />
              </span>
              <h2 id="brawler-editorial-title" className="font-extrabold text-base sm:text-[17px] tracking-tight text-zinc-100">
                {isEn ? `${displayName} Playstyle, Draft & Counter Guide` : `${data.nameJa}の立ち回り・特徴・対策ガイド`}
              </h2>
            </div>
            <span className="arena-brawler-role !mt-0">
              <Target aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              {editorial.role}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-[#dbe5f8]">{editorial.overview}</p>

          <div className="arena-brawler-strengths">
            <h3 className="text-[11px] font-extrabold tracking-wider text-[#ffe359]">
              {isEn ? "Key Strengths" : "主な強み"}
            </h3>
            <ul>
              {editorial.strengths.map(point => (
                <li key={point} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[#b6c5e2]">
                  <span
                    className="inline-grid place-items-center w-[18px] h-[18px] mt-0.5 rounded-full bg-emerald-400/15 border border-emerald-400/40 text-emerald-400 shrink-0"
                    aria-hidden="true"
                  >
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="arena-brawler-tips-grid">
            <article className="arena-brawler-tip-card is-playstyle">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-sky-400">
                <Compass aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                {isEn ? "Playstyle Tips" : "立ち回りのコツ"}
              </h3>
              <p className="text-[13px] leading-relaxed text-[#b6c5e2]">{editorial.playstyle}</p>
            </article>
            <article className="arena-brawler-tip-card is-draft">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-purple-400">
                <Layers aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                {isEn ? "Draft & Team Comp" : "ピック・編成の目安"}
              </h3>
              <p className="text-[13px] leading-relaxed text-[#b6c5e2]">{editorial.draftTip}</p>
            </article>
            <article className="arena-brawler-tip-card is-counter">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-orange-400">
                <ShieldAlert aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                {isEn ? "Counters & Weaknesses" : "対策・弱点"}
              </h3>
              <p className="text-[13px] leading-relaxed text-[#b6c5e2]">{editorial.counterplay}</p>
            </article>
          </div>
        </section>
      )}

      <div id="brawler-data" className="space-y-4">
        {visibleCohorts.map(type => (
          <section
            key={type}
            role={visibleCohorts.length > 1 ? "tabpanel" : undefined}
            id={`${type}-panel`}
            aria-labelledby={visibleCohorts.length > 1 ? `${type}-tab` : undefined}
            hidden={visibleCohorts.length > 1 && activeCohort !== type}
          >
            <StatsPanel
              data={data.cohorts[type]}
              cohort={type}
              isActive={activeCohort === type}
              visibleCohorts={visibleCohorts}
              onSelectCohort={setSelected}
              locale={locale}
            />
          </section>
        ))}
      </div>

      <div id="brawler-bottom" className="space-y-4 sm:space-y-5">
        {summary && (
          <section aria-labelledby="brawler-summary-title" className="arena-brawler-panel arena-brawler-summary-card">
            <h2 id="brawler-summary-title" className="font-extrabold text-[15px] text-zinc-100 flex items-center gap-2">
              <FileText aria-hidden="true" className="w-4 h-4 text-[#ffce00] shrink-0" />
              {isEn ? `${displayName} Meta Summary` : `${data.nameJa}の評価サマリー`}
            </h2>
            <DataSummary summary={summary} />
          </section>
        )}

        <section
          aria-labelledby={hasRelated ? "related-brawlers-title" : undefined}
          aria-label={hasRelated ? undefined : isEn ? "Related pages" : "関連ページ"}
          className="arena-brawler-panel"
        >
          {hasRelated && data.relatedBrawlers && (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="inline-grid place-items-center w-8 h-8 rounded-lg bg-[#ffce00]/15 border border-[#ffce00]/35 text-[#ffce00] shrink-0"
                  aria-hidden="true"
                >
                  <Users className="w-4 h-4" />
                </span>
                <h2 id="related-brawlers-title" className="font-extrabold text-base text-zinc-100">
                  {isEn ? "Other Brawlers" : "他のキャラの勝率・評価"}
                </h2>
              </div>
              <ul className="arena-brawler-related-grid">
                {data.relatedBrawlers.map(row => (
                  <li key={row.slug} className="min-w-0">
                    <Link prefetch={false} href={`/brawlers/${row.slug}`} className="arena-brawler-related-item group">
                      {row.imageUrl && (
                        <Image
                          src={row.imageUrl}
                          alt=""
                          width={36}
                          height={36}
                          loading="eager"
                          className="w-9 h-9 max-[640px]:w-[30px] max-[640px]:h-[30px] rounded-lg border border-white/15 bg-[#0c1428] object-cover shrink-0"
                        />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] max-[640px]:text-[12.5px] font-extrabold text-zinc-100 group-hover:text-[#ffe359] truncate">
                          {relatedBrawlerDisplayName(row, locale)}
                        </span>
                        <span className="block text-[11px] max-[640px]:text-[10px] font-bold text-[#8496ba] tabular-nums leading-tight">
                          {row.tier !== "N/A" ? `Tier ${row.tier}` : isEn ? "Low sample" : "データ不足"}
                          {row.winRate !== null && (
                            <>
                              {" · "}
                              <span className={winColor(row.winRate)}>
                                {isEn ? `${row.winRate.toFixed(1)}% WR` : `勝率${row.winRate.toFixed(1)}%`}
                              </span>
                            </>
                          )}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className={hasRelated ? "arena-brawler-nav-links" : "grid sm:grid-cols-2 gap-2.5"}>
            <Link href="/tier" className="arena-brawler-nav-btn is-tier group">
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Trophy aria-hidden="true" className="w-4 h-4 text-purple-300 shrink-0" />
                <span className="truncate">{isEn ? "Brawl Stars Tier List" : "最強キャラランキング（Tier表）"}</span>
              </span>
              <ArrowRight
                aria-hidden="true"
                className="w-4 h-4 text-[#8496ba] shrink-0 transition-transform group-hover:translate-x-0.5"
              />
            </Link>
            <Link href="/brawlers" className="arena-brawler-nav-btn is-dir group">
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Users aria-hidden="true" className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="truncate">{isEn ? "Browse All Brawlers" : "キャラ一覧を見る"}</span>
              </span>
              <ArrowRight
                aria-hidden="true"
                className="w-4 h-4 text-[#8496ba] shrink-0 transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </div>
        </section>

        <FaqSection id="faq-brawler" items={brawlerFaq(data, locale)} defaultOpenCount={1} />
      </div>
    </div>
  )
}
