"use client"

import { useBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { useEffect, useState } from "react"
import {
  BarChart3, Target, TrendingUp, Users, Swords, RefreshCw,
  Sparkles, ShieldAlert, Filter, ChevronRight, MapPin, CalendarDays, Activity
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

function formatShortTime(timeStr?: string) {
  if (!timeStr) return ""
  let parsed = timeStr
  if (timeStr.length >= 15 && timeStr.indexOf("T") === 8) {
    parsed = `${timeStr.slice(0, 4)}-${timeStr.slice(4, 6)}-${timeStr.slice(6, 8)}T${timeStr.slice(9, 11)}:${timeStr.slice(11, 13)}:${timeStr.slice(13, 15)}${timeStr.slice(15)}`
  }
  const d = new Date(parsed)
  if (Number.isNaN(d.getTime())) return timeStr
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`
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

function EvidencePill({ row }: { row: Stats }) {
  const tone = row.evidence === "high" ? "is-high" : row.evidence === "medium" ? "is-mid" : "is-low"
  return <span
    className={`arena-dash-ev ${tone}`}
    title={row.decided ? `勝率の目安幅: ${row.interval_low}〜${row.interval_high}%（95% Wilson区間）${row.reference_matches > 0 ? ` · 比較元 ${row.reference_matches.toLocaleString()}件` : ""}` : "勝敗が決まった試合がありません"}
  >
    {row.evidence === "low" ? "参考・10試合未満" : row.evidence === "medium" ? "蓄積中" : "30試合以上"}
  </span>
}

function WinRateCell({ row }: { row: Stats }) {
  const positive = row.gap !== null ? row.gap >= 0 : (row.win_rate ?? 50) >= 50
  const fillPct = Math.max(0, Math.min(100, row.win_rate ?? 0))
  const refPct = row.reference_win_rate !== null ? Math.max(0, Math.min(99.5, row.reference_win_rate)) : null
  return <div className="arena-dash-wr-cell">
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
  const positive = row.gap >= 0
  const partial = row.reference_coverage < 100
  return <span
    className={`arena-dash-pill ${positive ? "is-win" : "is-loss"}`}
    title={partial ? `比較対象の自分 ${rate(row.comparison_win_rate)}（${row.comparison_matches}戦）と全体勝率 ${rate(row.reference_win_rate)} の差` : `同条件の全体勝率 ${rate(row.reference_win_rate)} との差`}
  >
    {points(row.gap)}{partial ? "*" : ""}
  </span>
}

function DonutPulseCard({ data, recentBattles, matchType }: {
  data: Analysis; recentBattles: RecentBattlePreview[]; matchType: string
}) {
  const { wins, losses, draws, matches, win_rate, active_days, best_win_streak } = data.summary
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
  }).slice(0, 12)

  const formWins = scopedBattles.filter(b => b.result === "victory").length
  const formLosses = scopedBattles.filter(b => b.result === "defeat").length
  const moodLabel = win_rate === null ? null : win_rate >= 55 ? { text: "好調", cls: "is-win" } : win_rate >= 48 ? { text: "安定", cls: "is-mid" } : { text: "要調整", cls: "is-loss" }

  return <article className="arena-dash-panel arena-dash-donut-panel tabular-nums">
    <div className="arena-dash-panel-head">
      <div>
        <h3 className="arena-dash-panel-title">
          <Activity aria-hidden="true" className="w-4 h-4 text-emerald-400" />
          <span>直近{data.filters.days}日 パフォーマンス &amp; 試合フォーム</span>
        </h3>
        <p className="arena-dash-panel-sub">勝率ドーナツと直近の勝敗リズム</p>
      </div>
      {moodLabel && <span className={`arena-dash-pill ${moodLabel.cls}`}>{moodLabel.text}</span>}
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

      <div className="arena-dash-donut-kpis">
        <div className="arena-dash-mini-kpi">
          <span>戦績</span>
          <strong>
            <span className="text-emerald-400">{wins}勝</span>{" "}
            <span className="text-rose-400">{losses}敗</span>
            {draws > 0 ? <span className="text-slate-400"> {draws}分</span> : null}
          </strong>
        </div>
        <div className="arena-dash-mini-kpi">
          <span>最長連勝</span>
          <strong className="text-[#ffce00]">{best_win_streak}連勝</strong>
        </div>
        <div className="arena-dash-mini-kpi">
          <span>活動日数</span>
          <strong className="text-purple-300">{active_days}日分</strong>
        </div>
        <div className="arena-dash-mini-kpi">
          <span>{data.trend.comparable ? `前${data.trend.days}日比` : "最強モード"}</span>
          {data.trend.comparable ? (
            <strong className={(data.trend.delta ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"}>
              {points(data.trend.delta)}
            </strong>
          ) : bestMode ? (
            <strong className="text-sky-300 truncate" title={`${translateMode(bestMode.label)} ${rate(bestMode.win_rate)} (${bestMode.wins}勝${bestMode.losses}敗)`}>
              {translateMode(bestMode.label)} {Math.round(bestMode.win_rate ?? 0)}%
            </strong>
          ) : (
            <strong className="text-muted-foreground">—</strong>
          )}
        </div>
      </div>
    </div>

    <div className="arena-dash-form-box">
      <div className="arena-dash-form-head">
        <span>直近{scopedBattles.length > 0 ? `${scopedBattles.length}試合` : ""}のフォーム（左が最新）</span>
        {scopedBattles.length > 0 && (
          <span>
            <strong className="text-emerald-400">{formWins}勝</strong>{" "}
            <strong className="text-rose-400">{formLosses}敗</strong>
          </span>
        )}
      </div>
      {scopedBattles.length > 0 ? (
        <div className="arena-dash-form-dots" role="list" aria-label="直近試合の勝敗フォーム">
          {scopedBattles.map((battle, index) => {
            const code = battle.result === "victory" ? "W" : battle.result === "defeat" ? "L" : "D"
            const cls = battle.result === "victory" ? "is-w" : battle.result === "defeat" ? "is-l" : "is-d"
            const heroName = battle.hero ? getBrawlerInfo(battle.hero).nameJa : ""
            const tip = `${index === 0 ? "最新" : `${index + 1}試合前`}: ${battle.result === "victory" ? "勝利" : battle.result === "defeat" ? "敗北" : "引き分け"}${heroName ? ` · ${heroName}` : ""}${battle.mode ? ` (${translateMode(battle.mode)})` : ""}`
            return <span key={`${battle.time || "b"}-${index}`} role="listitem" title={tip} className={`arena-dash-fdot ${cls}`}>
              {code}
            </span>
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">表示できる直近の試合フォームがありません。</p>
      )}
    </div>
  </article>
}

function SessionBarsCard({ timeline, trendDays }: { timeline: DailyStats[]; trendDays: number }) {
  const activeDays = timeline.filter(row => row.matches > 0)
  const [showAllDays, setShowAllDays] = useState(false)
  const [selectedDate, setSelectedDate] = useState("")
  const visibleDays = showAllDays ? activeDays : activeDays.slice(-7)
  const selected = activeDays.find(row => row.date === selectedDate) ?? activeDays.at(-1) ?? null

  return <article className="arena-dash-panel tabular-nums">
    <div className="arena-dash-panel-head">
      <div>
        <h3 className="arena-dash-panel-title">
          <CalendarDays aria-hidden="true" className="w-4 h-4 text-sky-400" />
          <span>プレイ日別セッション推移{activeDays.length > 0 ? `（実プレイ${activeDays.length}日分）` : ""}</span>
        </h3>
        <p className="arena-dash-panel-sub">空白日を省き、記録のある日の勝敗バランスだけを表示</p>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>緑＝勝 / 赤＝敗</span>
        {activeDays.length > 7 && (
          <button type="button" onClick={() => setShowAllDays(v => !v)} className="text-[#ffe359] font-bold hover:underline">
            {showAllDays ? "最新7日に戻す" : `全${activeDays.length}日`}
          </button>
        )}
      </div>
    </div>

    {visibleDays.length > 0 ? (
      <>
        <div className="arena-dash-sessions" role="group" aria-label="プレイ日別セッション">
          {visibleDays.map(row => {
            const winPct = row.matches > 0 ? (row.wins / row.matches) * 100 : 0
            const lossPct = row.matches > 0 ? (row.losses / row.matches) * 100 : 0
            const isSel = selected?.date === row.date
            return <button
              key={row.date}
              type="button"
              aria-pressed={isSel}
              onClick={() => setSelectedDate(row.date)}
              className={`arena-dash-session-row${isSel ? " is-sel" : ""}`}
            >
              <strong className="text-slate-200">{dayLabel(row.date)}</strong>
              <span className="arena-dash-session-track" aria-hidden="true">
                {row.wins > 0 && <span className="arena-dash-session-win" style={{ width: `${winPct}%` }} />}
                {row.losses > 0 && <span className="arena-dash-session-loss" style={{ width: `${lossPct}%` }} />}
                {row.draws > 0 && <span className="arena-dash-session-draw" style={{ width: `${Math.max(0, 100 - winPct - lossPct)}%` }} />}
              </span>
              <span className="arena-dash-session-stat">
                <strong className="text-white">{row.win_rate !== null ? `${Math.round(row.win_rate)}%` : "—"}</strong>{" "}
                <span className="text-muted-foreground">({row.wins}W-{row.losses}L)</span>
              </span>
            </button>
          })}
        </div>
        {selected && (
          <div className="arena-dash-session-foot" aria-live="polite">
            <span>
              選択中：<strong className="text-[#ffce00]">{dayLabel(selected.date)}</strong>（{selected.matches}試合）
            </span>
            <span>
              <strong className="text-emerald-400">{selected.wins}勝</strong>{" "}
              <strong className="text-rose-400">{selected.losses}敗</strong>
              {selected.draws > 0 ? ` ${selected.draws}分` : ""} · 勝率 <strong className="text-white">{rate(selected.win_rate)}</strong>
            </span>
          </div>
        )}
      </>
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

  if (!rows.length) {
    return <p className="rounded-xl border border-dashed border-white/15 bg-[rgba(9,14,29,0.45)] p-6 text-center text-sm text-muted-foreground">
      この条件の戦績はまだありません。
    </p>
  }

  return <div className="space-y-3">
    {!compact && (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {rows.length}件{onSelect ? " · 項目を押すとその条件に絞り込み" : ""} · 紫の目印は同条件の全体勝率
        </p>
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
            {!compact && <th>試合数</th>}
            <th>戦績</th>
            <th>自分勝率</th>
            <th>全体勝率</th>
            <th>全体差</th>
            {!compact && <th>信頼度</th>}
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
                  </span>
                </button>
              </td>
              {!compact && <td className="font-bold text-slate-200">{row.matches}戦</td>}
              <td className="text-xs text-muted-foreground">
                <strong className="text-emerald-400">{row.wins}勝</strong>{" "}
                <strong className="text-rose-400">{row.losses}敗</strong>
                {row.draws > 0 ? ` ${row.draws}分` : ""}
                {compact ? <span className="ml-1 opacity-75">({row.matches})</span> : null}
              </td>
              <td><WinRateCell row={row} /></td>
              <td className="text-muted-foreground">{rate(row.reference_win_rate)}</td>
              <td><GapPill row={row} /></td>
              {!compact && <td><EvidencePill row={row} /></td>}
            </tr>
          })}
        </tbody>
      </table>
    </div>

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
      <div>
        <h3 className={`arena-dash-panel-title ${side === "allies" ? "text-emerald-400" : "text-rose-400"}`}>
          {side === "allies" ? <Users aria-hidden="true" className="w-4 h-4" /> : <Swords aria-hidden="true" className="w-4 h-4" />}
          <span>{side === "allies" ? "味方にいるときの成績" : "敵にいるときの成績"}</span>
        </h3>
        <p className="arena-dash-panel-sub">
          {side === "allies" ? "勝ちやすい傾向のある味方から表示" : "勝ちにくい傾向のある相手から表示"} · 5対戦以上
        </p>
      </div>
    </div>
    {rows.length > 0 ? (
      <div className="arena-table-wrap" tabIndex={0} role="region" aria-label={side === "allies" ? "味方相性テーブル" : "相手相性テーブル"}>
        <table className="arena-pro-table tabular-nums">
          <thead>
            <tr>
              <th>{side === "allies" ? "味方" : "相手"}</th>
              <th>戦績</th>
              <th>勝率</th>
              <th>目安幅</th>
              <th>全体参考</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const info = getBrawlerInfo(row.label)
              const wrTone = (row.win_rate ?? 50) >= 55 ? "is-win" : (row.win_rate ?? 50) < 45 ? "is-loss" : "is-mid"
              return <tr key={row.id}>
                <td>
                  <div className="flex items-center gap-2">
                    <Avatar className="size-7 shrink-0 rounded-lg border border-white/15">
                      <AvatarImage src={info.imageUrl} alt="" />
                      <AvatarFallback>{info.nameJa.slice(0, 1)}</AvatarFallback>
                    </Avatar>
                    <strong className="text-white">{info.nameJa}</strong>
                  </div>
                </td>
                <td className="text-xs text-muted-foreground">{row.wins}W {row.losses}L ({row.matches})</td>
                <td><span className={`arena-dash-pill ${wrTone}`}>{rate(row.win_rate)}</span></td>
                <td className="text-[11px] text-muted-foreground">{row.interval_low}〜{row.interval_high}%</td>
                <td className="text-xs text-muted-foreground">{rate(row.reference_win_rate)}</td>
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
  onSummaryMeta,
}: {
  playerTag: string
  revision: number
  activeTab: DashboardTab
  days: string
  matchType: string
  recentBattles?: RecentBattlePreview[]
  onNavigateTab: (tab: DashboardTab) => void
  onSummaryMeta?: (meta: { brawlerCount: number; matchCount: number }) => void
}) {
  useBrawlerCatalog()
  const [context, setContext] = useState({ scopeType: matchType, hero: "all", mode: "all", map: "all" })
  const [modeSubTab, setModeSubTab] = useState<"modes" | "maps" | "map_characters">("modes")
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

  // Pick smart positive highlight (fallback from strengths -> top positive-gap brawler so no empty void!)
  const topStrength = data?.strengths[0] ?? data?.characters
    .filter(c => c.matches >= 3 && (c.gap !== null ? c.gap > 0 : (c.win_rate ?? 0) >= 55))
    .sort((a, b) => (b.gap ?? (b.win_rate ?? 0) - 50) - (a.gap ?? (a.win_rate ?? 0) - 50) || b.matches - a.matches)[0] ?? null
  const topPractice = data?.practice[0] ?? null
  const topEnemy = data?.opponents[0] ?? null

  return <section aria-label="戦績分析" aria-busy={loading} className="space-y-4">
    {/* Collapsible Detailed Context Filter */}
    <details className="rounded-xl border border-white/10 bg-[rgba(14,22,44,0.72)] px-4">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-2.5 text-xs font-bold text-slate-300">
        <span className="flex items-center gap-2">
          <Filter aria-hidden="true" className="size-3.5 text-[#ffce00]" />
          <span>キャラ・モード・マップで詳細絞り込み</span>
          {(hero !== "all" || mode !== "all" || map !== "all") && (
            <Badge className="border border-[#ffce00]/40 bg-[#ffce00]/15 text-[#ffe359] text-[10px]">適用中</Badge>
          )}
        </span>
        <ChevronRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
      </summary>
      <div className="grid gap-3 pb-4 pt-1 sm:grid-cols-3">
        <FilterSelect
          label="分析キャラ"
          value={hero}
          disabled={loading}
          onChange={next => setContext({ scopeType: matchType, hero: next, mode, map })}
          options={[{ value: "all", label: "全キャラ" }, ...(data?.options.heroes || []).map(value => ({ value, label: getBrawlerInfo(value).nameJa }))]}
        />
        <FilterSelect
          label="分析モード"
          value={mode}
          disabled={loading}
          onChange={next => setContext({ scopeType: matchType, hero, mode: next, map: "all" })}
          options={[{ value: "all", label: "全モード" }, ...(data?.options.modes || []).map(value => ({ value, label: translateMode(value) }))]}
        />
        <FilterSelect
          label="分析マップ"
          value={map}
          disabled={loading}
          onChange={next => setContext({ scopeType: matchType, hero, mode, map: next })}
          options={[{ value: "all", label: "全マップ" }, ...(data?.options.maps || []).map(value => ({ value, label: translateMap(value) }))]}
        />
      </div>
    </details>

    {(hero !== "all" || mode !== "all" || map !== "all") && (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground">絞り込み中:</span>
        {[hero !== "all" ? getBrawlerInfo(hero).nameJa : "", mode !== "all" ? translateMode(mode) : "", map !== "all" ? translateMap(map) : ""]
          .filter(Boolean)
          .map(label => (
            <Badge key={label} className="border border-purple-500/35 bg-purple-500/15 text-purple-200">{label}</Badge>
          ))}
        <Button variant="ghost" size="sm" onClick={resetContext} className="h-7 px-2 text-xs text-[#ffe359]">
          絞り込みを解除
        </Button>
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

            {/* Row 2: Pro Meta-Gap Table | Coaching Highlights & Recent 3 Battles */}
            <div className="arena-dash-bento">
              <article className="arena-dash-panel">
                <div className="arena-dash-panel-head">
                  <div>
                    <h3 className="arena-dash-panel-title">
                      <BarChart3 aria-hidden="true" className="w-4 h-4 text-[#ffce00]" />
                      <span>キャラ別メタ・ギャップ</span>
                    </h3>
                    <p className="arena-dash-panel-sub">自分勝率と全体平均（紫の目印）を一目で比較</p>
                  </div>
                  {data.characters.length > 0 && (
                    <button type="button" onClick={() => onNavigateTab("brawlers")} className="arena-dash-link-btn">
                      全{data.characters.length}キャラ表を見る →
                    </button>
                  )}
                </div>
                <ProStatsTable rows={data.characters} dimension="character" compact onSelect={row => focusRow(row, "character")} />
              </article>

              <div className="space-y-4">
                <article className="arena-dash-panel">
                  <div className="arena-dash-panel-head">
                    <div>
                      <h3 className="arena-dash-panel-title">
                        <Sparkles aria-hidden="true" className="w-4 h-4 text-[#ffce00]" />
                        <span>注目ポイント &amp; 要改善</span>
                      </h3>
                      <p className="arena-dash-panel-sub">勝率と全体差から抽出した次のアクション</p>
                    </div>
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
                            <div className="text-xs font-extrabold text-white truncate">好調ピックアップ：{info.nameJa}</div>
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
                              {topPractice.wins}勝 {topPractice.losses}敗 · {topPractice.matches}試合
                              {topPractice.gap !== null ? ` (全体比 ${points(topPractice.gap)})` : ""}
                            </div>
                          </div>
                        </div>
                        <span className="arena-dash-pill is-loss shrink-0">{rate(topPractice.win_rate)}</span>
                      </button>
                    })()}

                    {topEnemy && (() => {
                      const info = getBrawlerInfo(topEnemy.label)
                      const lossRate = topEnemy.decided ? (topEnemy.losses / topEnemy.decided) * 100 : null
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
                              {topEnemy.wins}勝 {topEnemy.losses}敗 · {topEnemy.matches}対戦{lossRate !== null ? `（敗北率 ${lossRate.toFixed(1)}%）` : ""}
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
                </article>

                {recentBattles.length > 0 && (
                  <article className="arena-dash-panel">
                    <div className="arena-dash-panel-head">
                      <h3 className="arena-dash-panel-title">
                        <Swords aria-hidden="true" className="w-4 h-4 text-[#ffce00]" />
                        <span>直近バトル（最新3件）</span>
                      </h3>
                      <button type="button" onClick={() => onNavigateTab("battles")} className="arena-dash-link-btn">
                        すべての履歴へ →
                      </button>
                    </div>
                    <div className="space-y-2">
                      {recentBattles.slice(0, 3).map((battle, idx) => {
                        const bInfo = battle.hero ? getBrawlerInfo(battle.hero) : null
                        const isRanked = battle.type === "soloRanked" || battle.type === "teamRanked"
                        const isFriendly = battle.type === "friendly"
                        const tone = battle.result === "victory" ? "is-win" : battle.result === "defeat" ? "is-loss" : "is-draw"
                        return <button
                          key={`${battle.time || "recent"}-${idx}`}
                          type="button"
                          onClick={() => onNavigateTab("battles")}
                          className={`arena-dash-recent-row ${tone} tabular-nums`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {bInfo && (
                              <Avatar className="size-8 shrink-0 rounded-lg border border-white/15">
                                <AvatarImage src={bInfo.imageUrl} alt="" />
                                <AvatarFallback>{bInfo.nameJa.slice(0, 1)}</AvatarFallback>
                              </Avatar>
                            )}
                            <div className="min-w-0 text-left">
                              <div className="text-xs font-extrabold text-white truncate">
                                {bInfo?.nameJa || "—"} · {battle.mode ? translateMode(battle.mode) : "—"}
                              </div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                {battle.map ? translateMap(battle.map) : "—"} · {formatShortTime(battle.time)}
                              </div>
                            </div>
                          </div>
                          <strong className={`text-xs font-black shrink-0 ${isRanked ? "text-purple-300" : isFriendly ? "text-slate-400" : (battle.trophy_change ?? 0) > 0 ? "text-emerald-400" : (battle.trophy_change ?? 0) < 0 ? "text-rose-400" : "text-slate-300"}`}>
                            {isRanked ? "ランク戦" : isFriendly ? "フレンド" : battle.trophy_change != null ? `${battle.trophy_change > 0 ? "+" : ""}${battle.trophy_change} 🏆` : "—"}
                          </strong>
                        </button>
                      })}
                    </div>
                  </article>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "brawlers" && (
          <article className="arena-dash-panel">
            <div className="arena-dash-panel-head">
              <div>
                <h3 className="arena-dash-panel-title">
                  <TrendingUp aria-hidden="true" className="w-4 h-4 text-[#ffce00]" />
                  <span>キャラクター別パフォーマンス</span>
                </h3>
                <p className="arena-dash-panel-sub">勝率・全体平均差・信頼度（95% Wilson区間）を一覧比較</p>
              </div>
            </div>
            <ProStatsTable rows={data.characters} dimension="character" onSelect={row => focusRow(row, "character")} />
          </article>
        )}

        {activeTab === "modes" && (
          <article className="arena-dash-panel">
            <div className="arena-dash-panel-head">
              <div>
                <h3 className="arena-dash-panel-title">
                  <MapPin aria-hidden="true" className="w-4 h-4 text-sky-400" />
                  <span>モード・マップ別パフォーマンス</span>
                </h3>
                <p className="arena-dash-panel-sub">得意ルール・得意マップと改善対象をテーブルで比較</p>
              </div>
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
            </div>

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
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              勝敗が決まった3対3の{data.pair_matches}試合から集計（5対戦以上のキャラを表示）。味方・敵の編成全体やプレイヤーの影響を含む傾向です。
            </p>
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
