"use client"

import { useBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { useEffect, useState, type ReactNode } from "react"
import {
  BarChart3, TrendingUp, Users, Swords, RefreshCw,
  Sparkles, ShieldAlert, Filter, MapPin, CalendarDays, Activity, X, ChevronRight,
  Clock, Check
} from "lucide-react"
import { API_URL } from "@/lib/config"
import { getBrawlerInfo } from "@/lib/brawlers"
import { translateMap, translateMode, getModeIconUrl } from "@/lib/translations"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type DashboardTab = "summary" | "battles" | "brawlers" | "modes" | "pairs" | "roster"

export interface RecentBattleTeamMember {
  brawler?: string
  name?: string
  tag?: string
}

export interface RecentBattlePreview {
  result?: string
  type?: string
  time?: string
  mode?: string
  map?: string
  hero?: string
  trophy_change?: number | null
  my_team?: RecentBattleTeamMember[]
  opponent_teams?: RecentBattleTeamMember[][]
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
  dimension?: "character" | "map_character" | "mode"; supported?: boolean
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
const normalizeTag = (tag?: string) => (tag || "").trim().replace(/^#+/, "").toUpperCase().replace(/O/g, "0")

function formatShortTime(timeStr?: string): string {
  if (!timeStr) return ""
  let parsedTime = timeStr
  if (timeStr.length >= 15 && timeStr.indexOf("T") === 8) {
    parsedTime = `${timeStr.slice(0, 4)}-${timeStr.slice(4, 6)}-${timeStr.slice(6, 8)}T${timeStr.slice(9, 11)}:${timeStr.slice(11, 13)}:${timeStr.slice(13, 15)}${timeStr.slice(15)}`
  }
  const d = new Date(parsedTime)
  if (Number.isNaN(d.getTime())) return timeStr
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d)
  const part = (type: string) => parts.find(p => p.type === type)?.value ?? ""
  return `${part("month")}/${part("day")} ${part("hour")}:${part("minute")}`
}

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
    {row.reference_win_rate !== null && (
      <span className="arena-mobile-ref-label">全体 {rate(row.reference_win_rate)}</span>
    )}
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
  const summaryGapTone = data.summary.gap !== null
    ? data.summary.gap >= 2 ? "is-win" : data.summary.gap <= -2 ? "is-loss" : "is-neutral"
    : null
  const trendTone = data.trend.comparable && data.trend.delta !== null
    ? data.trend.delta >= 2 ? "is-win" : data.trend.delta <= -2 ? "is-loss" : "is-neutral"
    : null

  return <article className="arena-dash-panel arena-dash-donut-panel tabular-nums">
    <div className="arena-dash-panel-head">
      <h3 className="arena-dash-panel-title">
        <Activity aria-hidden="true" className="w-4 h-4 text-emerald-400" />
        <span>直近{data.filters.days}日の戦績</span>
      </h3>
      {(summaryGapTone || trendTone || moodLabel) && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {summaryGapTone && (
            <span
              className={`arena-dash-pill ${summaryGapTone}`}
              title={data.summary.reference_win_rate !== null ? `同条件の全体平均勝率 ${rate(data.summary.reference_win_rate)} と比較` : undefined}
            >
              全体平均比 {points(data.summary.gap)}
            </span>
          )}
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
                <span className="text-xs sm:text-[11px] font-semibold text-muted-foreground ml-1">({bestMode.wins}勝{bestMode.losses}敗)</span>
              </strong>
            ) : (
              <strong className="text-muted-foreground">—</strong>
            )}
          </dd>
        </div>
      </dl>
    </div>

    <div className="arena-dash-period-note">
      <span className="inline-flex items-center gap-1.5 font-semibold">
        <Clock aria-hidden="true" className="w-3.5 h-3.5 shrink-0 text-slate-400" />
        <span>
          {data.trend.comparable
            ? `前期比較：前期 ${rate(data.trend.previous.win_rate)}（${data.trend.previous.wins}勝${data.trend.previous.losses}敗）→ 今期 ${rate(data.trend.current.win_rate)}（${data.trend.current.wins}勝${data.trend.current.losses}敗）`
            : `前期比較：データ蓄積中（比較には前${data.filters.days}日分の記録が必要）`}
        </span>
      </span>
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
  const visibleDays = showAllDays ? activeDays : activeDays.slice(-5)
  const orderedDays = [...visibleDays].reverse()
  const maxMatches = Math.max(1, ...orderedDays.map(r => r.matches))

  return <article className="arena-dash-panel tabular-nums">
    <div className="arena-dash-panel-head">
      <div className="min-w-0">
        <h3 className="arena-dash-panel-title">
          <CalendarDays aria-hidden="true" className="w-4 h-4 text-sky-400" />
          <span>プレイ日別セッション</span>
        </h3>
        <p className="arena-dash-panel-sub">記録のある日ごとの勝敗と試合数</p>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
        {activeDays.length > 0 && <span className="arena-dash-pill is-neutral">実プレイ {activeDays.length}日</span>}
        {activeDays.length > 5 && (
          <button type="button" onClick={() => setShowAllDays(v => !v)} className="arena-dash-link-btn">
            {showAllDays ? "最新5日に戻す" : `全${activeDays.length}日を見る`}
          </button>
        )}
      </div>
    </div>

    {orderedDays.length > 0 ? (
      <>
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
                <span className="ml-1 text-xs sm:text-[11px] text-muted-foreground">
                  <span className="text-emerald-400/90">{row.wins}勝</span>{" "}
                  <span className="text-rose-400/90">{row.losses}敗</span>{" "}
                  <span className="opacity-75">({row.matches}戦)</span>
                </span>
              </span>
            </div>
          })}
        </div>
        <div className="arena-dash-session-legend">
          <span className="inline-flex items-center gap-2.5 font-semibold">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-2 rounded-[2px] bg-emerald-400" aria-hidden="true" />
              <span>緑 勝</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-2 rounded-[2px] bg-rose-400" aria-hidden="true" />
              <span>赤 敗</span>
            </span>
          </span>
          <span>バー長さ＝試合数</span>
        </div>
      </>
    ) : (
      <div className="rounded-xl border border-dashed border-white/15 bg-[rgba(9,14,29,0.5)] p-6 text-center text-xs text-muted-foreground">
        直近{trendDays}日間の保存済みプレイ記録がまだありません。自動同期をONにすると日別推移が蓄積されます。
      </div>
    )}
  </article>
}

function buildGoodReason(row: AnalysisRow): string {
  if (row.losses === 0 && row.wins >= 3) {
    return row.reference_win_rate !== null
      ? `${row.wins}戦全勝 · 全体平均 ${rate(row.reference_win_rate)}`
      : `${row.wins}戦全勝で好調`
  }
  if (row.reference_win_rate !== null && row.gap !== null && row.gap >= 15) {
    return `同条件の全体平均 ${rate(row.reference_win_rate)} を大きく上回る`
  }
  if (row.reference_win_rate !== null && row.gap !== null && row.gap >= 5) {
    return `勝率 ${rate(row.win_rate)} · 全体平均 ${rate(row.reference_win_rate)} を上回る`
  }
  if (row.reference_win_rate !== null) {
    return `勝率 ${rate(row.win_rate)} · 全体平均 ${rate(row.reference_win_rate)}`
  }
  return `${row.matches}戦で勝率 ${rate(row.win_rate)} を維持`
}

function buildPracticeReason(row: AnalysisRow): string {
  const lowNote = row.evidence === "low" || row.matches < 5 ? " · 参考値" : ""
  if (row.basis === "reference" || (row.reference_win_rate !== null && row.gap !== null && row.gap <= -5)) {
    if (row.reference_win_rate !== null && row.gap !== null && row.gap <= -15 && row.matches >= 5) {
      return `同条件${row.matches}戦で全体平均 ${rate(row.reference_win_rate)} を大きく下回る`
    }
    if (row.reference_win_rate !== null && (row.win_rate ?? 0) >= 50) {
      return `全体平均 ${rate(row.reference_win_rate)} より低め${lowNote}`
    }
    if (row.reference_win_rate !== null) {
      return `同条件${row.matches}戦で全体平均 ${rate(row.reference_win_rate)} を下回る${lowNote}`
    }
  }
  if (row.win_rate !== null && row.win_rate < 50) {
    return `同条件${row.matches}戦で負け越し（勝率 ${rate(row.win_rate)}）${lowNote}`
  }
  return `${row.matches}戦の成績から見直し候補${lowNote}`
}

function CoachingSection({ data, onFocusRow, onNavigateTab }: {
  data: Analysis
  onFocusRow: (row: AnalysisRow, dimension: string) => void
  onNavigateTab: (tab: DashboardTab) => void
}) {
  const [showAllPractice, setShowAllPractice] = useState(false)

  // Good picks: prioritize 5+ match winners over 3-match streaks
  const goodMap = new Map<string, AnalysisRow>()
  for (const row of [...data.strengths, ...data.characters]) {
    if (row.matches < 3 || row.win_rate === null || row.win_rate < 55) continue
    if (row.gap !== null && row.gap < 0) continue
    if (!goodMap.has(row.label)) goodMap.set(row.label, row)
  }
  const goodPicks = Array.from(goodMap.values())
    .sort((a, b) =>
      ((b.matches >= 5 ? 1 : 0) - (a.matches >= 5 ? 1 : 0)) ||
      ((b.gap ?? (b.win_rate ?? 0) - 50) * Math.min(b.matches, 10) - (a.gap ?? (a.win_rate ?? 0) - 50) * Math.min(a.matches, 10)) ||
      (b.matches - a.matches) ||
      ((b.win_rate ?? 0) - (a.win_rate ?? 0))
    )
    .slice(0, 3)

  // Practice / review candidates: up to 4 items (practice -> map_characters -> modes)
  type PracticeItem = { row: AnalysisRow; kind: "character" | "map_character" | "mode" }
  const practiceItems: PracticeItem[] = []
  const seenIds = new Set<string>()
  const seenKeys = new Set<string>()

  const pushPractice = (row: AnalysisRow, kind: "character" | "map_character" | "mode") => {
    const key = `${kind}:${row.label}:${row.map || ""}`
    if (seenIds.has(row.id) || seenKeys.has(key)) return
    seenIds.add(row.id)
    seenKeys.add(key)
    practiceItems.push({ row, kind })
  }

  for (const row of data.practice) {
    if ((row.win_rate !== null && row.win_rate < 50) || (row.gap !== null && row.gap <= -5)) {
      const kind = row.dimension || (row.map ? "map_character" : "character")
      pushPractice(row, kind)
      if (practiceItems.length >= 4) break
    }
  }

  if (practiceItems.length < 4) {
    const extraMapChars = [...data.map_characters]
      .filter(r => r.matches >= 3 && ((r.win_rate !== null && r.win_rate < 50) || (r.gap !== null && r.gap <= -10)))
      .sort((a, b) => (a.gap ?? (a.win_rate ?? 50) - 50) - (b.gap ?? (b.win_rate ?? 50) - 50) || b.matches - a.matches)
    for (const row of extraMapChars) {
      pushPractice(row, "map_character")
      if (practiceItems.length >= 4) break
    }
  }

  if (practiceItems.length < 4) {
    const extraModes = [...data.modes]
      .filter(r => r.matches >= 4 && r.gap !== null && r.gap <= -10)
      .sort((a, b) => (a.gap ?? 0) - (b.gap ?? 0) || b.matches - a.matches)
    for (const row of extraModes) {
      pushPractice(row, "mode")
      if (practiceItems.length >= 4) break
    }
  }

  const visiblePractice = showAllPractice ? practiceItems : practiceItems.slice(0, 3)

  return <div className="arena-dash-coaching-grid tabular-nums">
    {/* Left: Strengths / Recommended Picks */}
    <article className="arena-dash-panel is-coach-good">
      <div className="arena-dash-panel-head">
        <div className="min-w-0">
          <h3 className="arena-dash-panel-title">
            <Sparkles aria-hidden="true" className="w-4 h-4 text-emerald-400" />
            <span>あなたの得意キャラ</span>
          </h3>
          <p className="arena-dash-panel-sub">試合数と全体平均差から見つけた、頼れるピック候補</p>
        </div>
        <span className="arena-dash-pill is-win shrink-0">ピック推奨</span>
      </div>

      {goodPicks.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          {goodPicks.map(row => {
            const info = getBrawlerInfo(row.label)
            return <button
              key={row.id}
              type="button"
              onClick={() => onFocusRow(row, "character")}
              className="arena-coach-item is-good"
            >
              <div className="flex items-center justify-between gap-2.5 w-full min-w-0">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Avatar className="size-10 shrink-0 rounded-lg border border-emerald-400/35">
                    <AvatarImage src={info.imageUrl} alt="" />
                    <AvatarFallback>{info.nameJa.slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[15px] sm:text-sm font-black text-white truncate">{info.nameJa}</span>
                      <span className="arena-sample-tag">
                        {row.matches >= 10 ? `${row.matches}戦` : `${row.matches}戦·参考`}
                      </span>
                    </div>
                    <div className="text-[12.5px] sm:text-[11.5px] font-semibold text-muted-foreground mt-0.5">
                      <strong className="text-emerald-400">{row.wins}勝</strong>{" "}
                      <strong className="text-rose-400">{row.losses}敗</strong>
                      {row.draws > 0 ? ` ${row.draws}分` : ""} ({row.matches}戦)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[16px] sm:text-[15px] font-black text-emerald-400">{rate(row.win_rate)}</span>
                  <GapPill row={row} />
                </div>
              </div>
              <span className="arena-coach-reason is-good">
                <Check aria-hidden="true" className="w-3 h-3 shrink-0" />
                <span>{buildGoodReason(row)}</span>
              </span>
            </button>
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-white/15 bg-[rgba(9,14,29,0.5)] p-4 text-xs leading-relaxed text-muted-foreground">
          3戦以上で勝率55%以上の得意キャラがまだありません。試合を重ねるとここに抽出されます。
        </p>
      )}

      <div className="arena-coach-foot">
        <span>5戦以上で勝率・全体差が優秀なキャラを優先抽出</span>
        {data.characters.length > 0 && (
          <button type="button" onClick={() => onNavigateTab("brawlers")} className="arena-dash-link-btn">
            全{data.characters.length}キャラで比較 →
          </button>
        )}
      </div>
    </article>

    {/* Right: Practice / Review Candidates */}
    <article className="arena-dash-panel is-coach-warn">
      <div className="arena-dash-panel-head">
        <div className="min-w-0">
          <h3 className="arena-dash-panel-title">
            <ShieldAlert aria-hidden="true" className="w-4 h-4 text-rose-400" />
            <span>要練習・見直し候補（キャラ・マップ）</span>
          </h3>
          <p className="arena-dash-panel-sub">次に振り返りたいキャラとマップの組み合わせ</p>
        </div>
        <span className="arena-dash-pill is-loss shrink-0">見直し優先</span>
      </div>

      {visiblePractice.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          {visiblePractice.map(({ row, kind }) => {
            const isMode = kind === "mode"
            const info = isMode ? null : getBrawlerInfo(row.label)
            const title = row.map && info
              ? `${info.nameJa} × ${translateMap(row.map)}`
              : isMode
                ? `${translateMode(row.label)}（モード全体）`
                : info!.nameJa
            const wrColor = row.win_rate === null
              ? "text-muted-foreground"
              : row.win_rate >= 50
                ? "text-emerald-400"
                : "text-rose-400"

            return <button
              key={`${kind}-${row.id}`}
              type="button"
              onClick={() => onFocusRow(row, row.dimension || (row.map ? "map_character" : kind))}
              className="arena-coach-item is-warn"
            >
              <div className="flex items-center justify-between gap-2.5 w-full min-w-0">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {isMode ? (
                    <Avatar className="size-10 shrink-0 rounded-lg bg-rose-500/10 border border-rose-400/35 p-1.5">
                      <AvatarImage src={getModeIconUrl(row.label)} alt="" className="object-contain" />
                      <AvatarFallback><MapPin className="size-4 text-rose-300" /></AvatarFallback>
                    </Avatar>
                  ) : (
                    <Avatar className="size-10 shrink-0 rounded-lg border border-rose-400/35">
                      <AvatarImage src={info!.imageUrl} alt="" />
                      <AvatarFallback>{info!.nameJa.slice(0, 1)}</AvatarFallback>
                    </Avatar>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[15px] sm:text-sm font-black text-white leading-snug">{title}</span>
                      {row.map && row.mode && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/[0.08] border border-white/10 text-[11.5px] sm:text-[10.5px] font-bold text-slate-300 whitespace-nowrap shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={getModeIconUrl(row.mode)} alt="" className="w-3.5 h-3.5 sm:w-3 sm:h-3 object-contain" onError={e => { e.currentTarget.style.display = "none" }} />
                          <span>{translateMode(row.mode)}</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[12.5px] sm:text-[11.5px] font-semibold text-muted-foreground mt-0.5">
                      <strong className="text-emerald-400">{row.wins}勝</strong>{" "}
                      <strong className="text-rose-400">{row.losses}敗</strong>
                      {row.draws > 0 ? ` ${row.draws}分` : ""} ({row.matches}戦)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-[16px] sm:text-[15px] font-black ${wrColor}`}>{rate(row.win_rate)}</span>
                  <GapPill row={row} />
                </div>
              </div>
              <span className="arena-coach-reason is-warn">
                <span>{buildPracticeReason(row)}</span>
              </span>
            </button>
          })}

          {practiceItems.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllPractice(v => !v)}
              className="arena-dash-link-btn self-start text-[13px] sm:text-[11.5px]"
            >
              {showAllPractice ? "3件に戻す" : `残り${practiceItems.length - 3}件を表示`}
            </button>
          )}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-white/15 bg-[rgba(9,14,29,0.5)] p-4 text-xs leading-relaxed text-muted-foreground">
          現在、顕著な要練習・見直し候補はありません。好調を維持しています。
        </p>
      )}

      <div className="arena-coach-foot">
        <span>全体平均との差・負け越し優先で抽出</span>
        <button type="button" onClick={() => onNavigateTab("modes")} className="arena-dash-link-btn">
          モード・マップ詳細 →
        </button>
      </div>
    </article>
  </div>
}

function SynergySpotlightCard({ allies, opponents, onNavigateTab }: {
  allies: AnalysisRow[]
  opponents: AnalysisRow[]
  onNavigateTab: (tab: DashboardTab) => void
}) {
  const topAllies = allies.filter(r => r.win_rate !== null && r.win_rate >= 55).slice(0, 3)
  const topEnemies = opponents.filter(r => r.win_rate !== null && r.win_rate < 50).slice(0, 3)

  return <article className="arena-dash-panel tabular-nums">
    <div className="arena-dash-panel-head">
      <div className="min-w-0">
        <h3 className="arena-dash-panel-title">
          <Users aria-hidden="true" className="w-4 h-4 text-[#ffce00]" />
          <span>相性スポットライト（味方 / 敵 TOP3）</span>
        </h3>
        <p className="arena-dash-panel-sub">3対3の5対戦以上から抽出 · 主語を分離して表示</p>
      </div>
      <button type="button" onClick={() => onNavigateTab("pairs")} className="arena-dash-link-btn shrink-0">
        相性タブへ →
      </button>
    </div>

    <div className="flex flex-col gap-3 flex-1">
      <div className="arena-synergy-box is-ally">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13.5px] sm:text-xs font-black text-emerald-400">味方にいると好調 TOP3</span>
          <span className="arena-dash-pill is-win">味方チーム</span>
        </div>
        {topAllies.length > 0 ? (
          <div className="flex flex-col gap-2 sm:gap-1.5">
            {topAllies.map(row => {
              const info = getBrawlerInfo(row.label)
              return <div key={row.id} className="arena-synergy-row" title={evidenceTip(row)}>
                <div className="flex items-center gap-2.5 sm:gap-2 min-w-0">
                  <Avatar className="size-10 sm:size-7 shrink-0 rounded-lg border border-white/15">
                    <AvatarImage src={info.imageUrl} alt="" />
                    <AvatarFallback>{info.nameJa.slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="text-[15px] sm:text-[13px] font-extrabold text-white truncate">{info.nameJa}</div>
                    <div className="text-[12.5px] sm:text-[11px] font-semibold text-muted-foreground mt-0.5">
                      <strong className="text-emerald-400">{row.wins}勝</strong>{" "}
                      <strong className="text-rose-400">{row.losses}敗</strong> ({row.matches}戦)
                    </div>
                  </div>
                </div>
                <span className="arena-dash-pill is-win shrink-0">{rate(row.win_rate)}</span>
              </div>
            })}
          </div>
        ) : (
          <p className="text-[13px] sm:text-xs text-muted-foreground">5対戦以上で勝率55%以上の味方データはまだありません。</p>
        )}
      </div>

      <div className="arena-synergy-box is-enemy">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13.5px] sm:text-xs font-black text-rose-400">敵にいると苦戦 TOP3（BAN検討）</span>
          <span className="arena-dash-pill is-loss">敵チーム</span>
        </div>
        {topEnemies.length > 0 ? (
          <div className="flex flex-col gap-2 sm:gap-1.5">
            {topEnemies.map(row => {
              const info = getBrawlerInfo(row.label)
              return <div key={row.id} className="arena-synergy-row" title={evidenceTip(row)}>
                <div className="flex items-center gap-2.5 sm:gap-2 min-w-0">
                  <Avatar className="size-10 sm:size-7 shrink-0 rounded-lg border border-white/15">
                    <AvatarImage src={info.imageUrl} alt="" />
                    <AvatarFallback>{info.nameJa.slice(0, 1)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="text-[15px] sm:text-[13px] font-extrabold text-white truncate">{info.nameJa}</div>
                    <div className="text-[12.5px] sm:text-[11px] font-semibold text-muted-foreground mt-0.5">
                      <strong className="text-emerald-400">{row.wins}勝</strong>{" "}
                      <strong className="text-rose-400">{row.losses}敗</strong> ({row.matches}戦)
                    </div>
                  </div>
                </div>
                <span className="arena-dash-pill is-loss shrink-0">対戦勝率 {rate(row.win_rate)}</span>
              </div>
            })}
          </div>
        ) : (
          <p className="text-[13px] sm:text-xs text-muted-foreground">5対戦以上で勝率50%未満の苦手相手はまだありません。</p>
        )}
      </div>
    </div>
  </article>
}

function RecentBattlesPreviewCard({
  recentBattles,
  matchType,
  playerTag,
  onOpenBattles,
  onNavigateTab,
}: {
  recentBattles: RecentBattlePreview[]
  matchType: string
  playerTag: string
  onOpenBattles?: () => void
  onNavigateTab: (tab: DashboardTab) => void
}) {
  const normalizedSelfTag = normalizeTag(playerTag)
  const scoped = recentBattles.filter(b => {
    const isRanked = b.type === "soloRanked" || b.type === "teamRanked"
    if (matchType === "gachi") return isRanked
    if (matchType === "normal") return !isRanked && b.type !== "friendly"
    return true
  })
  const latestThree = scoped.slice(0, 3)
  const openBattles = () => (onOpenBattles ?? (() => onNavigateTab("battles")))()

  return <article className="arena-dash-panel tabular-nums">
    <div className="arena-dash-panel-head">
      <div className="min-w-0">
        <h3 className="arena-dash-panel-title">
          <Swords aria-hidden="true" className="w-4 h-4 text-[#ffce00]" />
          <span>直近バトル履歴（最新3件）</span>
        </h3>
        <p className="arena-dash-panel-sub">使用キャラ・マップ・3v3編成をサマリーからすぐ振り返り</p>
      </div>
      {recentBattles.length > 0 && (
        <button type="button" onClick={openBattles} className="arena-dash-link-btn shrink-0">
          全{recentBattles.length}件を見る →
        </button>
      )}
    </div>

    {latestThree.length > 0 ? (
      <div className="arena-recent-grid">
        {latestThree.map((battle, index) => {
          const heroInfo = getBrawlerInfo(battle.hero || "")
          const tone = battle.result === "victory" ? "is-win" : battle.result === "defeat" ? "is-loss" : "is-draw"
          const resultLabel = battle.result === "victory" ? "勝利" : battle.result === "defeat" ? "敗北" : "引分"
          const isRanked = battle.type === "soloRanked" || battle.type === "teamRanked"
          const isFriendly = battle.type === "friendly"
          const timeText = formatShortTime(battle.time)
          const myTeam = Array.isArray(battle.my_team) ? battle.my_team.slice(0, 3) : []
          const enemyTeam = Array.isArray(battle.opponent_teams) ? battle.opponent_teams.flat().slice(0, 3) : []

          let deltaNode: ReactNode
          if (typeof battle.trophy_change === "number") {
            const deltaTone = battle.trophy_change > 0 ? "is-draw" : battle.trophy_change < 0 ? "is-loss" : "is-neutral"
            deltaNode = (
              <span className={`arena-dash-pill ${deltaTone}`}>
                {battle.trophy_change > 0 ? "+" : ""}{battle.trophy_change} 🏆
              </span>
            )
          } else if (isRanked) {
            deltaNode = (
              <span className="arena-dash-pill border border-purple-400/35 bg-purple-500/15 text-purple-200">
                ガチバトル
              </span>
            )
          } else if (isFriendly) {
            deltaNode = <span className="arena-dash-pill is-neutral">フレンド</span>
          } else {
            deltaNode = <span className="text-xs font-semibold text-muted-foreground">—</span>
          }

          return <button
            key={`${battle.time || "recent"}-${battle.hero || "hero"}-${index}`}
            type="button"
            onClick={openBattles}
            className={`arena-recent-card ${tone}`}
          >
            <div className="flex items-center justify-between gap-2 min-w-0 w-full">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Avatar className="size-10 shrink-0 rounded-lg border border-white/15">
                  <AvatarImage src={heroInfo.imageUrl} alt="" />
                  <AvatarFallback>{heroInfo.nameJa.slice(0, 1)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[15px] sm:text-[13px] font-black text-white truncate">{heroInfo.nameJa}</span>
                    <span className={`arena-dash-pill ${tone}`}>{resultLabel}</span>
                  </div>
                  <div className="flex items-center gap-1 text-[12.5px] sm:text-[11px] font-semibold text-muted-foreground mt-0.5 min-w-0">
                    {battle.mode && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={getModeIconUrl(battle.mode)}
                        alt=""
                        className="w-3.5 h-3.5 object-contain shrink-0"
                        onError={e => { e.currentTarget.style.display = "none" }}
                      />
                    )}
                    <span className="truncate">
                      {battle.mode ? translateMode(battle.mode) : "バトル"}
                      {battle.map ? ` · ${translateMap(battle.map)}` : ""}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                {deltaNode}
                {timeText && <span className="text-xs sm:text-[10.5px] font-semibold text-slate-400">{timeText}</span>}
              </div>
            </div>

            {myTeam.length > 0 && (
              <div className="arena-recent-comp" aria-label="3対3編成">
                <div className="flex items-center gap-1.5 sm:gap-1 min-w-0">
                  {myTeam.map((member, mIdx) => {
                    const mInfo = getBrawlerInfo(member?.brawler || "")
                    const isSelf = Boolean(member?.tag) && normalizeTag(member.tag) === normalizedSelfTag
                    return (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={`m-${mIdx}`}
                        src={mInfo.imageUrl}
                        alt={mInfo.nameJa}
                        title={`${isSelf ? "自分" : "味方"}: ${mInfo.nameJa}`}
                        className={`w-7 h-7 sm:w-6 sm:h-6 rounded-md object-cover bg-slate-900 border ${isSelf ? "border-[#ffce00] ring-1 ring-[#ffce00]/45" : "border-sky-400/45"}`}
                      />
                    )
                  })}
                </div>
                <span className="font-mono text-[11px] sm:text-[10px] font-black tracking-wider text-slate-400 shrink-0">VS</span>
                <div className="flex items-center gap-1.5 sm:gap-1 min-w-0">
                  {enemyTeam.map((member, eIdx) => {
                    const eInfo = getBrawlerInfo(member?.brawler || "")
                    return (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={`e-${eIdx}`}
                        src={eInfo.imageUrl}
                        alt={eInfo.nameJa}
                        title={`敵: ${eInfo.nameJa}`}
                        className="w-7 h-7 sm:w-6 sm:h-6 rounded-md object-cover bg-slate-900 border border-rose-400/45"
                      />
                    )
                  })}
                </div>
              </div>
            )}
          </button>
        })}
      </div>
    ) : (
      <p className="rounded-xl border border-dashed border-white/15 bg-[rgba(9,14,29,0.45)] p-5 text-center text-xs text-muted-foreground">
        この条件に一致する直近バトル履歴はありません。
      </p>
    )}
  </article>
}

function ProStatsTable({ rows, dimension, onSelect, compact = false, allowCompactSort = false }: {
  rows: AnalysisRow[]
  dimension: "character" | "mode" | "map" | "map_character"
  onSelect?: (row: AnalysisRow) => void
  compact?: boolean
  allowCompactSort?: boolean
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
  const compactCaption = sort === "win_rate"
    ? "勝率が高い上位5体"
    : sort === "gap"
      ? "全体差が低い上位5体"
      : "試合数が多い上位5体"

  if (!rows.length) {
    return <p className="rounded-xl border border-dashed border-white/15 bg-[rgba(9,14,29,0.45)] p-6 text-center text-sm text-muted-foreground">
      この条件の戦績はまだありません。
    </p>
  }

  return <div className="space-y-2.5">
    {(!compact || allowCompactSort) && (
      <div className="flex flex-wrap items-center justify-between gap-2">
        {compact ? (
          <>
            <div className="arena-tier-seg-group arena-pro-sort-group" role="group" aria-label="並び替え">
              {([
                ["matches", "使用数順"],
                ["win_rate", "勝率順"],
                ["gap", "全体差順"],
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
            <span className="text-xs sm:text-[11px] font-semibold text-muted-foreground tabular-nums">{compactCaption}</span>
          </>
        ) : (
          <>
            <span className="text-xs text-muted-foreground tabular-nums">{rows.length}件</span>
            <div className="arena-tier-seg-group arena-pro-sort-group" role="group" aria-label="並び替え">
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
          </>
        )}
      </div>
    )}

    <div className="arena-table-wrap arena-pro-table-wrap" tabIndex={0} role="region" aria-label="戦績比較テーブル">
      <table className="arena-pro-table arena-pro-table-stats tabular-nums">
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

            return <tr key={row.id} className="arena-pro-row">
              <td className="arena-pro-cell-main">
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
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="font-extrabold text-white truncate">{title}</span>
                      {isChar && (
                        <span className="arena-sample-tag">
                          {row.matches >= 10 ? `${row.matches}戦` : "参考"}
                        </span>
                      )}
                    </span>
                    {subtitle && <span className="block text-xs sm:text-[11px] text-muted-foreground truncate">{subtitle}</span>}
                    <span className="arena-mobile-record">
                      <strong className="text-emerald-400">{row.wins}勝</strong>{" "}
                      <strong className="text-rose-400">{row.losses}敗</strong>
                      {row.draws > 0 ? ` ${row.draws}分` : ""}
                      <span className="opacity-80 ml-1">({row.matches}戦)</span>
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
              <td className="arena-pro-cell-wr"><WinRateCell row={row} /></td>
              <td className="arena-col-desktop text-muted-foreground">{rate(row.reference_win_rate)}</td>
              <td className="arena-pro-cell-gap">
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

    {(tableNotes.length > 0 || hasReference) && (
      <div className="space-y-1.5 pt-1">
        {tableNotes.length > 0 && (
          <p className="arena-dash-table-note">{tableNotes.join(" · ")}</p>
        )}
        {hasReference && (
          <details className="arena-dash-calc-help">
            <summary>計算方法を確認</summary>
            <p>
              同じキャラ・マップ・モードの全体平均勝率（バー上の紫線）と自分の勝率を比較しています。
              {hasPartialCoverage ? " * が付いた行は、全体データがある試合のみで算出した差です。" : ""}
              ±2.0pt以内はグレー（平均並み）表示です。
            </p>
          </details>
        )}
      </div>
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
      setModeSubTab("modes")
      onNavigateTab("modes")
    } else if (dimension === "map") {
      setContext({ scopeType: matchType, hero, mode: row.mode || "all", map: row.label })
      setModeSubTab("maps")
      onNavigateTab("modes")
    } else if (dimension === "map_character") {
      setContext({ scopeType: matchType, hero: row.label, mode: row.mode || "all", map: row.map || "all" })
      setModeSubTab("map_characters")
      onNavigateTab("modes")
    }
  }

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
            {/* Row 1: Win-Rate Donut + Period Note + Form Dots | Active-Day Session Bars */}
            <div className="arena-dash-pulse">
              <DonutPulseCard data={data} recentBattles={recentBattles} matchType={matchType} />
              <SessionBarsCard timeline={data.timeline} trendDays={data.filters.days} />
            </div>

            {/* Row 2: Dedicated 2-Card Coaching Section (Strengths | Practice/Review) */}
            <CoachingSection data={data} onFocusRow={focusRow} onNavigateTab={onNavigateTab} />

            {/* Row 3: Meta-Gap TOP5 | Ally & Enemy Synergy Spotlight */}
            <div className="arena-dash-bento">
              <article className="arena-dash-panel">
                <div className="arena-dash-panel-head">
                  <div className="min-w-0">
                    <h3 className="arena-dash-panel-title">
                      <BarChart3 aria-hidden="true" className="w-4 h-4 text-purple-400" />
                      <span>よく使うキャラのメタ・ギャップ分析（TOP5）</span>
                    </h3>
                    <p className="arena-dash-panel-sub">同じキャラ・マップ・モードの全体勝率（紫線）と比較</p>
                  </div>
                  {data.characters.length > 0 && (
                    <button type="button" onClick={() => onNavigateTab("brawlers")} className="arena-dash-link-btn shrink-0">
                      全{data.characters.length}キャラ →
                    </button>
                  )}
                </div>
                <ProStatsTable
                  rows={data.characters}
                  dimension="character"
                  compact
                  allowCompactSort
                  onSelect={row => focusRow(row, "character")}
                />
              </article>

              <SynergySpotlightCard
                allies={data.allies}
                opponents={data.opponents}
                onNavigateTab={onNavigateTab}
              />
            </div>

            {/* Row 4: Full-Width Recent 3 Battles Preview */}
            <RecentBattlesPreviewCard
              recentBattles={recentBattles}
              matchType={matchType}
              playerTag={playerTag}
              onOpenBattles={onOpenBattles}
              onNavigateTab={onNavigateTab}
            />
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
