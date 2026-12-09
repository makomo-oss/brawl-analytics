"use client"

import { useBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { useEffect, useState } from "react"
import {
  BarChart3, Target, TrendingUp, Users, Swords, RefreshCw,
  Sparkles, ShieldAlert, Filter, MapPin, CalendarDays, Activity, X, ChevronRight
} from "lucide-react"
import { API_URL } from "@/lib/config"
import { getBrawlerInfo } from "@/lib/brawlers"
import { translateMap, translateMode, getModeIconUrl } from "@/lib/translations"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type DashboardTab = "summary" | "battles" | "brawlers" | "modes" | "pairs" | "roster"

export interface RecentBattlePreview {
  result?: string
  type?: string
  time?: string
  mode?: string
  map?: string
  hero?: string
  trophy_change?: number | null
}

interface Stats {
  matches: number; wins: number; losses: number; draws: number; decided: number
  win_rate: number | null; interval_low: number | null; interval_high: number | null
  evidence: "low" | "medium" | "high"
  reference_win_rate: number | null; reference_matches: number; reference_coverage: number; gap: number | null
  comparison_matches: number; comparison_wins: number; comparison_win_rate: number | null
}
interface AnalysisRow extends Stats {
  id: string; label: string; mode?: string; map?: string
  dimension?: "character" | "map_character"; supported?: boolean
  basis?: "personal" | "reference"
}
interface DailyStats extends Stats { date: string }
interface Analysis {
  filters: { days: number; match_type: string; hero: string; mode: string; map: string }
  coverage: { retained_matches: number; earliest: string | null; latest: string | null; truncated: boolean; reference_available: boolean; history_days: number }
  options: { heroes: string[]; modes: string[]; maps: string[] }
  summary: Stats & { active_days: number; best_win_streak: number }
  trend: { days: number; current: Stats; previous: Stats; comparable: boolean; delta: number | null }
  timeline: DailyStats[]; characters: AnalysisRow[]; modes: AnalysisRow[]; maps: AnalysisRow[]
  map_characters: AnalysisRow[]; allies: AnalysisRow[]; opponents: AnalysisRow[]
  practice: AnalysisRow[]; strengths: AnalysisRow[]; pair_matches: number; generated_at: string
}

const rate = (value: number | null) => value === null ? "—" : `${value.toFixed(1)}%`
const points = (value: number | null) => value === null ? "—" : `${value > 0 ? "+" : ""}${value.toFixed(1)}pt`
const dayLabel = (value: string) => new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" }).format(new Date(value))

function FilterSelect({ label, value, onChange, options, disabled = false }: {
  label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; disabled?: boolean
}) {
  return <div className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-muted-foreground">
    <span>{label}</span>
    <Select items={options} value={value} disabled={disabled} onValueChange={next => { if (next !== null) onChange(next) }}>
      <SelectTrigger aria-label={label} className="w-full min-w-0 border-white/15 bg-[rgba(9,14,29,0.8)] text-foreground data-[size=default]:h-10"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
    </Select>
  </div>
}

function evidenceTip(row: Stats) {
  if (!row.decided) return "勝敗が決まった試合がありません"
  const note = row.evidence === "low" ? " · 10試合未満のため参考値" : row.evidence === "medium" ? " · データ蓄積中" : ""
  const ref = row.reference_matches > 0 ? ` · 比較元 ${row.reference_matches.toLocaleString()}件` : ""
  return `勝率の目安幅: ${row.interval_low}〜${row.interval_high}%（95% Wilson区間）${note}${ref}`
}

function WinRateCell({ row }: { row: Stats }) {
  const positive = (row.win_rate ?? 50) >= 50
  const fillPct = Math.max(0, Math.min(100, row.win_rate ?? 0))
  const refPct = row.reference_win_rate !== null ? Math.max(0, Math.min(99.5, row.reference_win_rate)) : null
  return <div className="arena-dash-wr-cell" title={evidenceTip(row)}>
    <strong className={row.win_rate === null ? "text-muted-foreground" : positive ? "text-emerald-400" : "text-rose-400"}>
      {rate(row.win_rate)}
    </strong>
    <div className="arena-dash-minibar" aria-hidden="true">
      {refPct !== null && <div className="arena-dash-minibar-ref" style={{ width: `${refPct}%` }} />}
      <div className={`arena-dash-minibar-fill ${positive ? "is-pos" : "is-neg"}`} style={{ width: `${fillPct}%` }} />
      {refPct !== null && <div className="arena-dash-minibar-mark" style={{ left: `${refPct}%` }} />}
    </div>
  </div>
}

function GapPill({ row }: { row: Stats }) {
  if (row.gap === null) return <span className="text-xs text-muted-foreground">—</span>
  const tone = row.gap >= 2.0 ? "is-win" : row.gap <= -2.0 ? "is-loss" : "is-neutral"
  const partial = row.reference_coverage < 100
  const lowSample = row.evidence === "low"
  const baseTip = partial
    ? `比較対象の自分 ${rate(row.comparison_win_rate)}（${row.comparison_matches}戦）と全体勝率 ${rate(row.reference_win_rate)} の差`
    : `同条件の全体勝率 ${rate(row.reference_win_rate)} との差`
  return <span
    className={`arena-dash-pill ${tone}${lowSample ? " is-low-sample" : ""}`}
    title={`${baseTip}${lowSample ? "（10試合未満のため参考値）" : ""}`}
  >
    {points(row.gap)}{partial ? "*" : ""}
  </span>
}

function DonutPulseCard({ data, recentBattles, matchType }: {
  data: Analysis; recentBattles: RecentBattlePreview[]; matchType: string
}) {
  const { wins, losses, draws, matches, win_rate, best_win_streak } = data.summary
  const winPct = matches > 0 ? (wins / matches) * 100 : 0
  const lossPct = matches > 0 ? (losses / matches) * 100 : 0
  const donutBg = matches > 0
    ? `conic-gradient(#10b981 0 ${winPct}%, #f43f5e ${winPct}% ${winPct + lossPct}%, #64748b ${winPct + lossPct}% 100%)`
    : "conic-gradient(#1e293b 0 100%)"

  const bestMode = [...data.modes]
    .filter(m => m.matches >= 3 && m.win_rate !== null)
    .sort((a, b) => (b.win_rate ?? 0) - (a.win_rate ?? 0) || b.matches - a.matches)[0]

  const scopedBattles = recentBattles.filter(b => {
    if (b.result !== "victory" && b.result !== "defeat" && b.result !== "draw") return false
    const isRanked = b.type === "soloRanked" || b.type === "teamRanked"
    if (matchType === "gachi") return isRanked
    if (matchType === "normal") return !isRanked && b.type !== "friendly"
    return true
  }).slice(0, 10)

  const formWins = scopedBattles.filter(b => b.result === "victory").length
  const formLosses = scopedBattles.filter(b => b.result === "defeat").length
  const moodLabel = win_rate === null ? null : win_rate >= 55 ? { text: "好調", cls: "is-win" } : win_rate >= 48 ? { text: "安定", cls: "is-mid" } : { text: "要調整", cls: "is-loss" }
  const trendTone = data.trend.comparable && data.trend.delta !== null
    ? data.trend.delta >= 2 ? "is-win" : data.trend.delta <= -2 ? "is-loss" : "is-neutral"
    : null

  return <article className="arena-dash-panel arena-dash-donut-panel tabular-nums">
    <div className="arena-dash-panel-head">
      <h3 className="arena-dash-panel-title">
        <Activity aria-hidden="true" className="w-4 h-4 text-emerald-400" />
        <span>直近{data.filters.days}日の戦績</span>
      </h3>
      {(moodLabel || trendTone) && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {trendTone && (
            <span className={`arena-dash-pill ${trendTone}`}>
              前{data.trend.days}日比 {points(data.trend.delta)}
            </span>
          )}
          {moodLabel && <span className={`arena-dash-pill ${moodLabel.cls}`}>{moodLabel.text}</span>}
        </div>
      )}
    </div>

    <div className="arena-dash-donut-row">
      <div className="arena-dash-donut" style={{ background: donutBg }} aria-label={`勝率 ${rate(win_rate)} (${matches}試合)`}>
        <div className="arena-dash-donut-inner">
          <strong className={win_rate === null ? "text-muted-foreground" : win_rate >= 50 ? "text-emerald-400" : "text-rose-400"}>
            {rate(win_rate)}
          </strong>
          <span>{matches.toLocaleString()}試合</span>
        </div>
      </div>

      <dl className="arena-dash-metrics-list">
        <div className="arena-dash-metric-row">
          <dt>戦績</dt>
          <dd>
            <strong className="text-emerald-400">{wins}勝</strong>{" "}
            <strong className="text-rose-400">{losses}敗</strong>
            {draws > 0 ? <span className="text-slate-400 ml-1">{draws}分</span> : null}
          </dd>
        </div>
        <div className="arena-dash-metric-row">
          <dt>最長連勝</dt>
          <dd><strong className="text-[#ffce00]">{best_win_streak}連勝</strong></dd>
        </div>
        <div className="arena-dash-metric-row">
          <dt>最強モード</dt>
          <dd>
            {bestMode ? (
              <strong className="text-sky-300" title={`${translateMode(bestMode.label)} ${rate(bestMode.win_rate)} (${bestMode.wins}勝${bestMode.losses}敗)`}>
                {translateMode(bestMode.label)} <span className="text-white">{Math.round(bestMode.win_rate ?? 0)}%</span>
                <span className="text-[11px] font-semibold text-muted-foreground ml-1">({bestMode.wins}勝{bestMode.losses}敗)</span>
              </strong>
            ) : (
              <strong className="text-muted-foreground">—</strong>
            )}
          </dd>
        </div>
      </dl>
    </div>

    <div className="arena-dash-form-box">
      <div className="arena-dash-form-head">
        <span>直近{scopedBattles.length > 0 ? `${scopedBattles.length}試合` : ""}のフォーム</span>
        {scopedBattles.length > 0 && (
          <span>
            <strong className="text-emerald-400">{formWins}勝</strong>{" "}
            <strong className="text-rose-400">{formLosses}敗</strong>
          </span>
        )}
      </div>
      {scopedBattles.length > 0 ? (() => {
        const orderedFormBattles = [...scopedBattles].reverse()
        return <div className="arena-dash-form-dots" role="list" aria-label="直近試合の勝敗フォーム">
          {orderedFormBattles.map((battle, index) => {
            const isLatest = index === orderedFormBattles.length - 1
            const matchesAgo = orderedFormBattles.length - 1 - index
            const code = battle.result === "victory" ? "W" : battle.result === "defeat" ? "L" : "D"
            const cls = battle.result === "victory" ? "is-w" : battle.result === "defeat" ? "is-l" : "is-d"
            const heroName = battle.hero ? getBrawlerInfo(battle.hero).nameJa : ""
            const tip = `${isLatest ? "最新" : `${matchesAgo + 1}試合前`}: ${battle.result === "victory" ? "勝利" : battle.result === "defeat" ? "敗北" : "引き分け"}${heroName ? ` · ${heroName}` : ""}${battle.mode ? ` (${translateMode(battle.mode)})` : ""}`
            return <span key={`${battle.time || "b"}-${index}`} role="listitem" title={tip} className={`arena-dash-fdot ${cls}${isLatest ? " is-latest" : ""}`}>
              {code}
            </span>
          })}
        </div>
      })() : (
        <p className="text-xs text-muted-foreground">表示できる直近の試合フォームがありません。</p>
      )}
    </div>
  </article>
}

function SessionBarsCard({ timeline, trendDays }: { timeline: DailyStats[]; trendDays: number }) {
  const activeDays = timeline.filter(row => row.matches > 0)
  const [showAllDays, setShowAllDays] = useState(false)
  const visibleDays = showAllDays ? activeDays : activeDays.slice(-7)
  const orderedDays = [...visibleDays].reverse()
  const maxMatches = Math.max(1, ...orderedDays.map(r => r.matches))

  return <article className="arena-dash-panel tabular-nums">
    <div className="arena-dash-panel-head">
      <h3 className="arena-dash-panel-title">
        <CalendarDays aria-hidden="true" className="w-4 h-4 text-sky-400" />
        <span>プレイ日別セッション</span>
      </h3>
      <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
        {activeDays.length > 0 && <span>実プレイ {activeDays.length}日</span>}
        {activeDays.length > 7 && (
          <button type="button" onClick={() => setShowAllDays(v => !v)} className="arena-dash-link-btn">
            {showAllDays ? "最新7日" : `全${activeDays.length}日`}
          </button>
        )}
      </div>
    </div>

    {orderedDays.length > 0 ? (
      <div className="arena-dash-sessions" role="list" aria-label="プレイ日別セッション">
        {orderedDays.map(row => {
          const winPct = row.matches > 0 ? (row.wins / row.matches) * 100 : 0
          const lossPct = row.matches > 0 ? (row.losses / row.matches) * 100 : 0
          const trackPct = Math.round(30 + (row.matches / maxMatches) * 70)
          return <div
            key={row.date}
            role="listitem"
            title={`${dayLabel(row.date)}: ${row.matches}試合（${row.wins}勝 ${row.losses}敗${row.draws > 0 ? ` ${row.draws}分` : ""}・勝率 ${rate(row.win_rate)}）`}
            className="arena-dash-session-row"
          >
            <strong className="text-slate-200">{dayLabel(row.date)}</strong>
            <span className="arena-dash-session-bar-wrap" aria-hidden="true">
              <span className="arena-dash-session-track" style={{ width: `${trackPct}%` }}>
                {row.wins > 0 && <span className="arena-dash-session-win" style={{ width: `${winPct}%` }} />}
                {row.losses > 0 && <span className="arena-dash-session-loss" style={{ width: `${lossPct}%` }} />}
                {row.draws > 0 && <span className="arena-dash-session-draw" style={{ width: `${Math.max(0, 100 - winPct - lossPct)}%` }} />}
              </span>
            </span>
            <span className="arena-dash-session-stat">
              <strong className="text-white">{row.win_rate !== null ? `${Math.round(row.win_rate)}%` : "—"}</strong>
              <span className="ml-1.5 text-[11px] text-muted-foreground">
                <span className="text-emerald-400/90">{row.wins}勝</span>{" "}
                <span className="text-rose-400/90">{row.losses}敗</span>
              </span>
            </span>
          </div>
        })}
      </div>
    ) : (
      <div className="rounded-xl border border-dashed border-white/15 bg-[rgba(9,14,29,0.5)] p-6 text-center text-xs text-muted-foreground">
        直近{trendDays}日間の保存済みプレイ記録がまだありません。自動同期をONにすると日別推移が蓄積されます。
      </div>
    )}
  </article>
}

function ProStatsTable({ rows, dimension, onSelect, compact = false }: {
  rows: AnalysisRow[]; dimension: "character" | "mode" | "map" | "map_character"; onSelect?: (row: AnalysisRow) => void; compact?: boolean
}) {
  const [sort, setSort] = useState<"matches" | "win_rate" | "gap">("matches")
  const [expanded, setExpanded] = useState(false)

  const sorted = [...rows].sort((a, b) =>
    sort === "win_rate"
      ? (b.win_rate ?? -1) - (a.win_rate ?? -1) || b.matches - a.matches
      : sort === "gap"
        ? (a.gap ?? Infinity) - (b.gap ?? Infinity) || b.matches - a.matches
        : b.matches - a.matches
  )

  const limit = compact ? 5 : 15
  const visible = compact ? sorted.slice(0, limit) : expanded ? sorted : sorted.slice(0, limit)
  const hasPartialCoverage = visible.some(row => row.gap !== null && row.reference_coverage < 100)
  const hasReference = visible.some(row => row.reference_win_rate !== null)
  const tableNotes = [
    hasReference ? "紫線＝全体平均" : "",
    hasPartialCoverage ? "* 全体データがある試合のみで算出" : "",
  ].filter(Boolean)

  if (!rows.length) {
    return <p className="rounded-xl border border-dashed border-white/15 bg-[rgba(9,14,29,0.45)] p-6 text-center text-sm text-muted-foreground">
      この条件の戦績はまだありません。
    </p>
  }

  return <div className="space-y-2.5">
    {!compact && (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground tabular-nums">{rows.length}件</span>
        <div className="arena-tier-seg-group" role="group" aria-label="並び替え">
          {([
            ["matches", "試合数順"],
            ["win_rate", "勝率順"],
            ["gap", "全体差が低い順"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={sort === key}
              onClick={() => setSort(key)}
              className={`arena-tier-seg-btn${sort === key ? " is-active" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    )}

    <div className="arena-table-wrap" tabIndex={0} role="region" aria-label="戦績比較テーブル">
      <table className="arena-pro-table tabular-nums">
        <thead>
          <tr>
            <th>{dimension === "character" ? "キャラ" : dimension === "mode" ? "モード" : dimension === "map" ? "マップ" : "キャラ × マップ"}</th>
            <th className="arena-col-desktop">戦績</th>
            <th>自分勝率</th>
            <th className="arena-col-desktop">全体勝率</th>
            <th>全体差</th>
          </tr>
        </thead>
        <tbody>
          {visible.map(row => {
            const isChar = dimension === "character" || dimension === "map_character"
            const info = isChar ? getBrawlerInfo(row.label) : null
            const title = isChar ? info!.nameJa : dimension === "mode" ? translateMode(row.label) : translateMap(row.label)
            const subtitle = row.map
              ? `${translateMap(row.map)}${row.mode ? ` · ${translateMode(row.mode)}` : ""}`
              : dimension === "map" && row.mode
                ? translateMode(row.mode)
                : null

            return <tr key={row.id}>
              <td>
                <button
                  type="button"
                  disabled={!onSelect}
                  onClick={() => onSelect?.(row)}
                  className="arena-pro-name-btn"
                >
                  {isChar ? (
                    <Avatar className="size-8 shrink-0 rounded-lg border border-white/15">
                      <AvatarImage src={info!.imageUrl} alt="" />
                      <AvatarFallback>{info!.nameJa.slice(0, 1)}</AvatarFallback>
                    </Avatar>
                  ) : (
                    <Avatar className="size-8 shrink-0 rounded-lg bg-white/5 border border-white/10 p-1">
                      <AvatarImage src={getModeIconUrl(row.mode || row.label)} alt="" className="object-contain" />
                      <AvatarFallback><MapPin className="size-4 text-purple-300" /></AvatarFallback>
                    </Avatar>
                  )}
                  <span className="min-w-0 text-left">
                    <span className="block font-extrabold text-white truncate">{title}</span>
                    {subtitle && <span className="block text-[11px] text-muted-foreground truncate">{subtitle}</span>}
                    <span className="arena-mobile-record">
                      <span className="text-emerald-400">{row.wins}勝</span>{" "}
                      <span className="text-rose-400">{row.losses}敗</span>
                      <span className="opacity-70 ml-1">({row.matches})</span>
                      {row.reference_win_rate !== null && (
                        <span className="opacity-70 ml-1.5">全体{rate(row.reference_win_rate)}</span>
                      )}
                    </span>
                  </span>
                </button>
              </td>
              <td className="arena-col-desktop text-xs text-muted-foreground">
                <strong className="text-emerald-400">{row.wins}勝</strong>{" "}
                <strong className="text-rose-400">{row.losses}敗</strong>
                {row.draws > 0 ? ` ${row.draws}分` : ""}
                <span className="ml-1 opacity-70">({row.matches})</span>
              </td>
              <td><WinRateCell row={row} /></td>
              <td className="arena-col-desktop text-muted-foreground">{rate(row.reference_win_rate)}</td>
              <td>
                <div className="flex items-center justify-between gap-1.5">
                  <GapPill row={row} />
                  {onSelect && <ChevronRight aria-hidden="true" className="arena-pro-row-chevron" />}
                </div>
              </td>
            </tr>
          })}
        </tbody>
      </table>
    </div>

    {tableNotes.length > 0 && (
      <p className="arena-dash-table-note">{tableNotes.join(" · ")}</p>
    )}

    {!compact && rows.length > limit && (
      <Button variant="outline" size="sm" onClick={() => setExpanded(v => !v)}>
        {expanded ? `${limit}件に戻す` : `全${rows.length}件を表示`}
      </Button>
    )}
  </div>
}

function PairProTable({ rows, side }: { rows: AnalysisRow[]; side: "allies" | "opponents" }) {
  return <article className="arena-dash-panel">
    <div className="arena-dash-panel-head">
      <h3 className={`arena-dash-panel-title ${side === "allies" ? "text-emerald-400" : "text-rose-400"}`}>
        {side === "allies" ? <Users aria-hidden="true" className="w-4 h-4" /> : <Swords aria-hidden="true" className="w-4 h-4" />}
        <span>{side === "allies" ? "味方にいるとき" : "敵にいるとき"}</span>
      </h3>
      <span className="text-xs text-muted-foreground">5対戦以上</span>
    </div>
    {rows.length > 0 ? (
      <div className="arena-table-wrap" tabIndex={0} role="region" aria-label={side === "allies" ? "味方相性テーブル" : "相手相性テーブル"}>
        <table className="arena-pro-table tabular-nums">
          <thead>
            <tr>
              <th>{side === "allies" ? "味方" : "相手"}</th>
              <th>戦績</th>
              <th>勝率</th>
              <th className="arena-col-desktop">全体参考</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const info = getBrawlerInfo(row.label)
              const wrTone = (row.win_rate ?? 50) >= 55 ? "is-win" : (row.win_rate ?? 50) < 45 ? "is-loss" : "is-mid"
              return <tr key={row.id} title={evidenceTip(row)}>
                <td>
                  <div className="flex items-center gap-2">
                    <Avatar className="size-7 shrink-0 rounded-lg border border-white/15">
                      <AvatarImage src={info.imageUrl} alt="" />
                      <AvatarFallback>{info.nameJa.slice(0, 1)}</AvatarFallback>
                    </Avatar>
                    <strong className="text-white">{info.nameJa}</strong>
                  </div>
                </td>
                <td className="text-xs text-muted-foreground">
                  <strong className="text-emerald-400">{row.wins}勝</strong>{" "}
                  <strong className="text-rose-400">{row.losses}敗</strong>
                </td>
                <td><span className={`arena-dash-pill ${wrTone}`}>{rate(row.win_rate)}</span></td>
                <td className="arena-col-desktop text-xs text-muted-foreground">{rate(row.reference_win_rate)}</td>
              </tr>
            })}
          </tbody>
        </table>
      </div>
    ) : (
      <p className="text-sm leading-relaxed text-muted-foreground">
        5対戦以上のデータがありません。期間を広げるか、自動同期で戦績を蓄積してください。
      </p>
    )}
  </article>
}

export default function PlayerAnalysis({
  playerTag,
  revision,
  activeTab,
  days,
  matchType,
  recentBattles = [],
  onNavigateTab,
  onOpenBattles,
  onSummaryMeta,
}: {
  playerTag: string
  revision: number
  activeTab: DashboardTab
  days: string
  matchType: string
  recentBattles?: RecentBattlePreview[]
  onNavigateTab: (tab: DashboardTab) => void
  onOpenBattles?: () => void
  onSummaryMeta?: (meta: { brawlerCount: number; matchCount: number }) => void
}) {
  useBrawlerCatalog()
  const [context, setContext] = useState({ scopeType: matchType, hero: "all", mode: "all", map: "all" })
  const [modeSubTab, setModeSubTab] = useState<"modes" | "maps" | "map_characters">("modes")
  const [filterOpen, setFilterOpen] = useState(false)
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<{ key: string; data?: Analysis; error?: string }>({ key: "" })

  const hero = context.scopeType === matchType ? context.hero : "all"
  const mode = context.scopeType === matchType ? context.mode : "all"
  const map = context.scopeType === matchType ? context.map : "all"

  const query = new URLSearchParams({ days, match_type: matchType, hero, mode, map_id: map }).toString()
  const requestKey = `${playerTag}:${revision}:${query}:${retry}`
  const loading = result.key !== requestKey
  const data = result.data

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    async function load() {
      try {
        const response = await fetch(`${API_URL}/player/${encodeURIComponent(playerTag.replace(/^#+/, ""))}/analysis?${query}`, { signal: controller.signal })
        if (!response.ok) throw new Error("保存済みの戦績分析を取得できませんでした。")
        const analysis: Analysis = await response.json()
        if (active) {
          setResult({ key: requestKey, data: analysis })
          onSummaryMeta?.({ brawlerCount: analysis.characters.length, matchCount: analysis.summary.matches })
        }
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setResult({ key: requestKey, error: error instanceof Error ? error.message : "分析の取得に失敗しました。" })
        }
      }
    }
    load()
    return () => { active = false; controller.abort() }
    // onSummaryMeta is a stable setter wrapper in PlayerView
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerTag, query, requestKey])

  if (activeTab === "battles" || activeTab === "roster") {
    return null
  }

  function resetContext() {
    setContext({ scopeType: matchType, hero: "all", mode: "all", map: "all" })
  }

  function focusRow(row: AnalysisRow, dimension: string) {
    if (dimension === "character") {
      setContext({ scopeType: matchType, hero: row.label, mode, map })
      onNavigateTab("brawlers")
    } else if (dimension === "mode") {
      setContext({ scopeType: matchType, hero, mode: row.label, map: "all" })
      onNavigateTab("modes")
    } else if (dimension === "map") {
      setContext({ scopeType: matchType, hero, mode: row.mode || "all", map: row.label })
      onNavigateTab("modes")
    } else if (dimension === "map_character") {
      setContext({ scopeType: matchType, hero: row.label, mode: row.mode || "all", map: row.map || "all" })
      onNavigateTab("modes")
    }
  }

  // Pick highlights with strict thresholds so neutral/winning records are never mislabeled
  const topStrength = data?.strengths.find(c => c.win_rate !== null && c.win_rate >= 55 && (c.gap === null || c.gap >= 0))
    ?? data?.characters
      .filter(c => c.matches >= 3 && c.win_rate !== null && c.win_rate >= 55 && (c.gap === null || c.gap >= 0))
      .sort((a, b) => (b.gap ?? (b.win_rate ?? 0) - 50) - (a.gap ?? (a.win_rate ?? 0) - 50) || (b.win_rate ?? 0) - (a.win_rate ?? 0) || b.matches - a.matches)[0]
    ?? null
  const topPractice = data?.practice.find(c => (c.win_rate !== null && c.win_rate < 50) || (c.gap !== null && c.gap <= -5)) ?? null
  const topEnemy = data?.opponents.find(c => c.win_rate !== null && c.win_rate < 50) ?? null

  const hasContextFilter = hero !== "all" || mode !== "all" || map !== "all"

  const filterDrawer = filterOpen && activeTab !== "summary" ? (
    <div className="arena-dash-filter-drawer">
      <FilterSelect
        label="キャラ"
        value={hero}
        disabled={loading}
        onChange={next => setContext({ scopeType: matchType, hero: next, mode, map })}
        options={[{ value: "all", label: "全キャラ" }, ...(data?.options.heroes || []).map(value => ({ value, label: getBrawlerInfo(value).nameJa }))]}
      />
      <FilterSelect
        label="モード"
        value={mode}
        disabled={loading}
        onChange={next => setContext({ scopeType: matchType, hero, mode: next, map: "all" })}
        options={[{ value: "all", label: "全モード" }, ...(data?.options.modes || []).map(value => ({ value, label: translateMode(value) }))]}
      />
      <FilterSelect
        label="マップ"
        value={map}
        disabled={loading}
        onChange={next => setContext({ scopeType: matchType, hero, mode, map: next })}
        options={[{ value: "all", label: "全マップ" }, ...(data?.options.maps || []).map(value => ({ value, label: translateMap(value) }))]}
      />
    </div>
  ) : null

  const filterToggleBtn = (
    <button
      type="button"
      aria-expanded={filterOpen}
      onClick={() => setFilterOpen(v => !v)}
      className={`arena-dash-filter-btn${filterOpen || hasContextFilter ? " is-active" : ""}`}
    >
      <Filter aria-hidden="true" className="size-3.5" />
      <span>絞り込み</span>
      {hasContextFilter && <span className="size-1.5 rounded-full bg-[#ffce00]" aria-hidden="true" />}
    </button>
  )

  return <section aria-label="戦績分析" aria-busy={loading} className="space-y-4">
    {hasContextFilter && (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground">絞り込み中:</span>
        {[hero !== "all" ? getBrawlerInfo(hero).nameJa : "", mode !== "all" ? translateMode(mode) : "", map !== "all" ? translateMap(map) : ""]
          .filter(Boolean)
          .map(label => (
            <Badge key={label} className="border border-purple-500/35 bg-purple-500/15 text-purple-200">{label}</Badge>
          ))}
        <button type="button" onClick={resetContext} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold text-[#ffe359] hover:bg-white/5">
          <X aria-hidden="true" className="size-3" />
          <span>解除</span>
        </button>
      </div>
    )}

    {loading ? (
      <div role="status" className="arena-dash-panel py-14 items-center justify-center text-center text-sm text-muted-foreground">
        <RefreshCw className="size-5 animate-spin text-[#ffce00]" />
        <span>保存済みの戦績を分析中…</span>
      </div>
    ) : result.error ? (
      <div role="alert" className="arena-dash-panel border-destructive/40 items-center text-center py-8">
        <p className="text-sm text-rose-300">{result.error}</p>
        <Button variant="outline" size="sm" onClick={() => setRetry(value => value + 1)}>分析を再取得</Button>
      </div>
    ) : data && (
      <>
        {data.coverage.truncated && (
          <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
            保存済み戦績が多いため、最新10,000試合に限定して分析しています。
          </p>
        )}
        {!data.coverage.reference_available && (
          <p role="status" className="text-xs text-amber-300">
            全体の比較データを取得できていません。個人成績のみ表示しています。
          </p>
        )}

        {activeTab === "summary" && (
          <div className="space-y-4">
            {/* Row 1: Win-Rate Donut + Form Dots | Active-Day Session Bars */}
            <div className="arena-dash-pulse">
              <DonutPulseCard data={data} recentBattles={recentBattles} matchType={matchType} />
              <SessionBarsCard timeline={data.timeline} trendDays={data.filters.days} />
            </div>

            {/* Row 2: Top 5 Brawlers | Action Highlights */}
            <div className="arena-dash-bento">
              <article className="arena-dash-panel">
                <div className="arena-dash-panel-head">
                  <h3 className="arena-dash-panel-title">
                    <BarChart3 aria-hidden="true" className="w-4 h-4 text-[#ffce00]" />
                    <span>主要キャラ（上位5体）</span>
                  </h3>
                  {data.characters.length > 0 && (
                    <button type="button" onClick={() => onNavigateTab("brawlers")} className="arena-dash-link-btn">
                      全{data.characters.length}キャラ →
                    </button>
                  )}
                </div>
                <ProStatsTable rows={data.characters} dimension="character" compact onSelect={row => focusRow(row, "character")} />
              </article>

              <article className="arena-dash-panel">
                <div className="arena-dash-panel-head">
                  <h3 className="arena-dash-panel-title">
                    <Sparkles aria-hidden="true" className="w-4 h-4 text-[#ffce00]" />
                    <span>注目ポイント</span>
                  </h3>
                </div>
                <div className="space-y-2">
                  {topStrength && (() => {
                    const info = getBrawlerInfo(topStrength.label)
                    return <button type="button" onClick={() => focusRow(topStrength, "character")} className="arena-dash-highlight is-good">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="size-9 shrink-0 rounded-lg border border-emerald-400/35">
                          <AvatarImage src={info.imageUrl} alt="" />
                          <AvatarFallback>{info.nameJa.slice(0, 1)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 text-left">
                          <div className="text-xs font-extrabold text-white truncate">好調：{info.nameJa}</div>
                          <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                            {topStrength.wins}勝 {topStrength.losses}敗{topStrength.gap !== null ? ` · 全体比 ${points(topStrength.gap)}` : ""}
                          </div>
                        </div>
                      </div>
                      <span className="arena-dash-pill is-win shrink-0">{rate(topStrength.win_rate)}</span>
                    </button>
                  })()}

                  {topPractice && (() => {
                    const info = getBrawlerInfo(topPractice.label)
                    return <button type="button" onClick={() => focusRow(topPractice, topPractice.dimension || "character")} className="arena-dash-highlight is-warn">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="size-9 shrink-0 rounded-lg border border-rose-400/35">
                          <AvatarImage src={info.imageUrl} alt="" />
                          <AvatarFallback>{info.nameJa.slice(0, 1)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 text-left">
                          <div className="text-xs font-extrabold text-white truncate">
                            <Target aria-hidden="true" className="inline w-3.5 h-3.5 text-rose-400 mr-1 -mt-0.5" />
                            要改善：{info.nameJa}{topPractice.map ? `（${translateMap(topPractice.map)}）` : ""}
                          </div>
                          <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                            {topPractice.wins}勝 {topPractice.losses}敗{topPractice.gap !== null ? ` · 全体比 ${points(topPractice.gap)}` : ""}
                          </div>
                        </div>
                      </div>
                      <span className="arena-dash-pill is-loss shrink-0">{rate(topPractice.win_rate)}</span>
                    </button>
                  })()}

                  {topEnemy && (() => {
                    const info = getBrawlerInfo(topEnemy.label)
                    return <button type="button" onClick={() => onNavigateTab("pairs")} className="arena-dash-highlight is-warn">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="size-9 shrink-0 rounded-lg border border-rose-400/35">
                          <AvatarImage src={info.imageUrl} alt="" />
                          <AvatarFallback>{info.nameJa.slice(0, 1)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 text-left">
                          <div className="text-xs font-extrabold text-white truncate">
                            <ShieldAlert aria-hidden="true" className="inline w-3.5 h-3.5 text-rose-400 mr-1 -mt-0.5" />
                            警戒相手：敵の{info.nameJa}
                          </div>
                          <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                            {topEnemy.wins}勝 {topEnemy.losses}敗 · 対戦勝率
                          </div>
                        </div>
                      </div>
                      <span className="arena-dash-pill is-loss shrink-0">{rate(topEnemy.win_rate)}</span>
                    </button>
                  })()}

                  {!topStrength && !topPractice && !topEnemy && (
                    <p className="rounded-xl bg-[rgba(9,14,29,0.5)] p-4 text-xs leading-relaxed text-muted-foreground">
                      自動同期で戦績を蓄積すると、好調キャラや要改善ポイントがここに表示されます。
                    </p>
                  )}
                </div>

                {recentBattles.length > 0 && (
                  <div className="mt-auto pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground tabular-nums">最新バトル履歴 {recentBattles.length}件</span>
                    <button type="button" onClick={() => (onOpenBattles ?? (() => onNavigateTab("battles")))()} className="arena-dash-link-btn">
                      バトル履歴を見る →
                    </button>
                  </div>
                )}
              </article>
            </div>
          </div>
        )}

        {activeTab === "brawlers" && (
          <article className="arena-dash-panel">
            <div className="arena-dash-panel-head">
              <h3 className="arena-dash-panel-title">
                <TrendingUp aria-hidden="true" className="w-4 h-4 text-[#ffce00]" />
                <span>キャラクター別</span>
              </h3>
              {filterToggleBtn}
            </div>
            {filterDrawer}
            <ProStatsTable rows={data.characters} dimension="character" onSelect={row => focusRow(row, "character")} />
          </article>
        )}

        {activeTab === "modes" && (
          <article className="arena-dash-panel">
            <div className="arena-dash-panel-head">
              <div className="arena-tier-seg-group" role="tablist" aria-label="条件種別切替">
                {([
                  ["modes", `モード別 (${data.modes.length})`],
                  ["maps", `マップ別 (${data.maps.length})`],
                  ["map_characters", `キャラ×マップ (${data.map_characters.length})`],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={modeSubTab === key}
                    onClick={() => setModeSubTab(key)}
                    className={`arena-tier-seg-btn${modeSubTab === key ? " is-active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {filterToggleBtn}
            </div>
            {filterDrawer}

            {modeSubTab === "modes" && (
              <ProStatsTable rows={data.modes} dimension="mode" onSelect={row => focusRow(row, "mode")} />
            )}
            {modeSubTab === "maps" && (
              <ProStatsTable rows={data.maps} dimension="map" onSelect={row => focusRow(row, "map")} />
            )}
            {modeSubTab === "map_characters" && (
              <ProStatsTable rows={data.map_characters} dimension="map_character" onSelect={row => focusRow(row, "map_character")} />
            )}
          </article>
        )}

        {activeTab === "pairs" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground tabular-nums">
                3対3の{data.pair_matches}試合から集計（5対戦以上）
              </p>
              {filterToggleBtn}
            </div>
            {filterDrawer}
            <div className="grid gap-4 lg:grid-cols-2">
              <PairProTable rows={data.allies} side="allies" />
              <PairProTable rows={data.opponents} side="opponents" />
            </div>
          </div>
        )}
      </>
    )}
  </section>
}
