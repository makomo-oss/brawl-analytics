"use client"

import { useBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { useState, useEffect, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Search, Trophy, Swords, Building2, Users, User, Zap, Sparkles, MapPin, ChevronDown } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getBrawlerInfo, getRankImage } from "@/lib/brawlers"
import { translateMode, translateMap, getModeIconUrl } from "@/lib/translations"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { API_URL } from "@/lib/config"
import PlayerAnalysis, { type DashboardTab } from "./player-analysis"
import PlayerAutoSync from "./player-auto-sync"
import { brawlerPath } from "@/lib/brawler-paths"
import { getPlayerBrawlerSorts, sortPlayerBrawlers, type PlayerBrawlerSort } from "@/lib/player-brawler-sort"
import { isValidBrawlTagFormat, normalizeBrawlTag } from "@/lib/brawl-tag"
import { shouldQueryNameSuggestions, shouldShowSuggestionPanel, type SuggestionSearchState } from "@/lib/player-search"
import { SearchNoMatchNotice, SearchTagHintFooter, SuggestionEmptyGuidance } from "@/components/player-search-guidance"
import { useLocale } from "@/lib/locale-context"
import { localizePath, stripLocalePrefix, type Locale } from "@/lib/i18n"

const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

function formatBattleTime(timeStr: string, locale: Locale = "ja") {
  if (!timeStr) return ""

  // Brawl Stars API format: "20240718T123045.000Z"
  // Convert to valid ISO 8601: "2024-07-18T12:30:45.000Z"
  let parsedTime = timeStr
  if (timeStr.length >= 15 && timeStr.indexOf("T") === 8) {
    const yyyy = timeStr.substring(0, 4)
    const MM = timeStr.substring(4, 6)
    const dd = timeStr.substring(6, 8)
    const HH = timeStr.substring(9, 11)
    const mm = timeStr.substring(11, 13)
    const ss = timeStr.substring(13, 15)
    const msZ = timeStr.substring(15)
    parsedTime = `${yyyy}-${MM}-${dd}T${HH}:${mm}:${ss}${msZ}`
  }

  const d = new Date(parsedTime)
  if (isNaN(d.getTime())) return timeStr

  const hh = d.getHours().toString().padStart(2, "0")
  const mm = d.getMinutes().toString().padStart(2, "0")
  if (locale === "en") {
    return `${EN_MONTHS[d.getMonth()]} ${d.getDate()}, ${hh}:${mm}`
  }
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`
}

function translateRole(role: string, locale: Locale = "ja"): string {
  if (!role) return locale === "en" ? "Member" : "メンバー"
  const r = role.toLowerCase().replace(/[\s_\-]/g, "")
  if (locale === "en") {
    if (r === "president") return "President"
    if (r === "vicepresident") return "Vice President"
    if (r === "senior") return "Senior"
    if (r === "member") return "Member"
    return role
  }
  if (r === "president") return "会長"
  if (r === "vicepresident") return "副会長"
  if (r === "senior") return "シニア"
  if (r === "member") return "メンバー"
  return role
}

interface ComponentItem {
  id: number
  name: string
}

interface Brawler {
  id: number
  name: string
  power: number
  rank: number
  trophies: number
  highestTrophies: number
  gadgets: ComponentItem[]
  starPowers: ComponentItem[]
  gears: { id: number; name: string; level: number }[]
  hyperCharges: ComponentItem[]
}

interface DashboardData {
  player_tag: string
  source?: "saved" | "profile-only"
  profile?: {
    name: string
    icon_id: number
    trophies: number
    highest_trophies: number
    highest_rank: number
    ranked_elo: number
    highest_ranked_elo: number
    ranked_rank: number
    highest_ranked_rank: number
    level: number
    club_name: string
    club_tag?: string
    "3v3_victories": number
  }
  brawlers?: Brawler[]
  recent_battles?: any[]
  gap_analysis?: any[]
  insights?: {
    gap_analysis: any[]
    hidden_weapons: string[]
    needs_practice: string[]
    mode_analysis: {
      mode: string
      matches: number
      wins: number
      win_rate: number
      star_player_count: number
      top_brawlers: string[]
    }[]
  }
}

export default function PlayerView({ defaultTag }: { defaultTag?: string }) {
  useBrawlerCatalog()
  const locale = useLocale()
  const isEn = locale === "en"
  const numLocale = isEn ? "en-US" : "ja-JP"
  const brawlerSortOptions = getPlayerBrawlerSorts(locale)
  const params = useParams()
  const router = useRouter()
  void router
  const routeTag = defaultTag || (params?.tag ? decodeURIComponent(String(params.tag)) : "")
  const appliedRouteTag = useRef<string | undefined>(undefined)

  const [searchMode, setSearchMode] = useState<"player" | "club">("player")
  const [playerTag, setPlayerTag] = useState(routeTag ? (routeTag.startsWith("#") ? routeTag : `#${routeTag}`) : "")
  const [clubInput, setClubInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [loadingClub, setLoadingClub] = useState(false)
  const [data, setData] = useState<DashboardData | null>(null)
  const [analysisRevision, setAnalysisRevision] = useState(0)
  const [clubData, setClubData] = useState<any | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [noMatchNotice, setNoMatchNotice] = useState<{ target: "player" | "club"; query: string } | null>(null)
  const [battleTab, setBattleTab] = useState("all")
  const [resultFilter, setResultFilter] = useState<"all" | "victory" | "defeat">("all")
  const [modeFilter, setModeFilter] = useState<string>("all")
  const [brawlerSort, setBrawlerSort] = useState<PlayerBrawlerSort>("trophies")
  const [activeTab, setActiveTab] = useState<DashboardTab>("summary")
  const [analysisDays, setAnalysisDays] = useState("30")
  const [analysisType, setAnalysisType] = useState("all")
  const [analysisMeta, setAnalysisMeta] = useState<{ brawlerCount: number; matchCount: number }>({ brawlerCount: 0, matchCount: 0 })
  const [expandedBattles, setExpandedBattles] = useState<Record<string, boolean>>({})
  const [showAllBattles, setShowAllBattles] = useState(false)

  // プレイヤー名検索サジェスト用ステート
  const [suggestions, setSuggestions] = useState<any[]>([])
  const [suggestionState, setSuggestionState] = useState<SuggestionSearchState>("idle")
  const [candidates, setCandidates] = useState<any[]>([])
  const [candidateModalOpen, setCandidateModalOpen] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)

  // クラブ名検索サジェスト用ステート
  const [clubSuggestions, setClubSuggestions] = useState<any[]>([])
  const [clubSuggestionState, setClubSuggestionState] = useState<SuggestionSearchState>("idle")
  const [showClubSuggestions, setShowClubSuggestions] = useState(false)

  const searchContainerRef = useRef<HTMLDivElement>(null)
  const playerInputRef = useRef<HTMLInputElement>(null)
  const clubInputRef = useRef<HTMLInputElement>(null)
  const dashboardNavRef = useRef<HTMLElement>(null)
  const pendingTabScrollRef = useRef(false)

  // クライアントサイド・インメモリキャッシュ (0ms即時表示用)
  const dashboardCacheRef = useRef<Record<string, any>>({})

  const clubCacheRef = useRef<Record<string, any>>({})
  const activeSyncAbortRef = useRef<AbortController | null>(null)
  const activeSyncSeqRef = useRef(0)

  useEffect(() => {
    return () => {
      activeSyncAbortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!pendingTabScrollRef.current) return
    pendingTabScrollRef.current = false
    const target = dashboardNavRef.current
    if (!target) return
    const rafId = window.requestAnimationFrame(() => {
      const headerOffset = window.innerWidth <= 640 ? 72 : 88
      const top = Math.max(0, Math.round(window.scrollY + target.getBoundingClientRect().top - headerOffset))
      window.scrollTo({ top, behavior: "auto" })
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [activeTab])

  const handleNavigateTab = (tab: DashboardTab) => {
    const navTop = dashboardNavRef.current?.getBoundingClientRect().top ?? 0
    if (tab === "battles" || navTop < 88) {
      pendingTabScrollRef.current = true
    }
    setActiveTab(tab)
  }

  // 外部クリックでサジェストを閉じる
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false)
        setShowClubSuggestions(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  // プレイヤー検索のデバウンス処理（リアルタイム検索・AbortController付き）
  useEffect(() => {
    const trimmed = (playerTag || "").trim()
    if (!shouldQueryNameSuggestions(trimmed)) {
      setSuggestions([])
      setSuggestionState("idle")
      setShowSuggestions(false)
      return
    }

    setSuggestionState("searching")
    const controller = new AbortController()
    const timeoutId = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/player/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal
        })
        if (res.ok) {
          const result = await res.json()
          if (Array.isArray(result) && result.length > 0) {
            setSuggestions(result)
            setSuggestionState("results")
            setShowSuggestions(true)
          } else {
            setSuggestions([])
            setSuggestionState("empty")
            setShowSuggestions(true)
          }
        } else {
          setSuggestions([])
          setSuggestionState("idle")
          setShowSuggestions(false)
        }
      } catch (error: any) {
        if (error.name !== "AbortError") {
          console.error("Failed to search players", error)
          setSuggestions([])
          setSuggestionState("idle")
          setShowSuggestions(false)
        }
      }
    }, 120)

    return () => {
      clearTimeout(timeoutId)
      controller.abort()
    }
  }, [playerTag])

  // クラブ検索のデバウンス処理（リアルタイム検索・AbortController付き）
  useEffect(() => {
    const trimmed = (clubInput || "").trim()
    if (!shouldQueryNameSuggestions(trimmed)) {
      setClubSuggestions([])
      setClubSuggestionState("idle")
      setShowClubSuggestions(false)
      return
    }

    setClubSuggestionState("searching")
    const controller = new AbortController()
    const timeoutId = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/club/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal
        })
        if (res.ok) {
          const result = await res.json()
          if (Array.isArray(result) && result.length > 0) {
            setClubSuggestions(result)
            setClubSuggestionState("results")
            setShowClubSuggestions(true)
          } else {
            setClubSuggestions([])
            setClubSuggestionState("empty")
            setShowClubSuggestions(true)
          }
        } else {
          setClubSuggestions([])
          setClubSuggestionState("idle")
          setShowClubSuggestions(false)
        }
      } catch (error: any) {
        if (error.name !== "AbortError") {
          console.error("Failed to search clubs", error)
          setClubSuggestions([])
          setClubSuggestionState("idle")
          setShowClubSuggestions(false)
        }
      }
    }, 120)

    return () => {
      clearTimeout(timeoutId)
      controller.abort()
    }
  }, [clubInput])

  const focusTagSearchInput = (target: "player" | "club") => {
    setErrorMsg(null)
    setNoMatchNotice(null)
    if (target === "player") {
      setSearchMode("player")
      setPlayerTag("#")
      setSuggestions([])
      setSuggestionState("idle")
      setShowSuggestions(false)
      requestAnimationFrame(() => playerInputRef.current?.focus())
    } else {
      setSearchMode("club")
      setClubInput("#")
      setClubSuggestions([])
      setClubSuggestionState("idle")
      setShowClubSuggestions(false)
      requestAnimationFrame(() => clubInputRef.current?.focus())
    }
  }

  // URL パラメータ(defaultTag)でタグが渡された場合、初回自動同期を実行
  useEffect(() => {
    // Returning to a preserved tab must not restart the URL-triggered sync or
    // clear an in-progress club view. A changed query still loads its player.
    const normalizedCurrent = normalizeBrawlTag(appliedRouteTag.current || "")
    const normalizedNext = normalizeBrawlTag(defaultTag || "")
    if (appliedRouteTag.current === defaultTag || (normalizedCurrent && normalizedCurrent === normalizedNext)) return
    appliedRouteTag.current = defaultTag
    if (defaultTag) {
      const formattedTag = defaultTag.startsWith("#") ? defaultTag : `#${defaultTag}`
      setPlayerTag(formattedTag)
      handleSync(formattedTag)
    }
  }, [defaultTag])

  const handleSync = async (overrideTag?: string) => {
    const rawInput = (overrideTag !== undefined ? overrideTag : playerTag || "").trim()
    if (!rawInput) return

    activeSyncAbortRef.current?.abort()
    const controller = new AbortController()
    activeSyncAbortRef.current = controller
    const reqId = ++activeSyncSeqRef.current
    const isCurrent = () => reqId === activeSyncSeqRef.current && !controller.signal.aborted

    setShowSuggestions(false)
    setSuggestions([])
    setSuggestionState("idle")
    setErrorMsg(null)
    setNoMatchNotice(null)
    setClubData(null)
    setLoadingClub(false)
    setModeFilter("all")
    setExpandedBattles({})
    setShowAllBattles(false)

    try {
      let finalTag = rawInput
      let fellBackFromNameSearch = false
      const cleanInput = rawInput.replace(/^#+/, "").trim()

      if (!overrideTag && !rawInput.startsWith("#")) {
        // '#' 始まりでない入力は英数字名を含め先に名前検索 API を照会する
        setLoading(true)
        let searchSucceeded = false
        try {
          const searchRes = await fetch(`${API_URL}/player/search?q=${encodeURIComponent(rawInput)}`, {
            signal: controller.signal
          })
          if (!isCurrent()) return
          if (searchRes.ok) {
            searchSucceeded = true
            const results = await searchRes.json()
            if (!isCurrent()) return
            if (Array.isArray(results) && results.length > 0) {
              if (results.length === 1) {
                const pTag = results[0].player_tag || results[0].tag
                const formattedTag = `#${normalizeBrawlTag(String(pTag))}`
                finalTag = formattedTag
                setPlayerTag(formattedTag)
              } else {
                // 複数件ヒットした場合は候補モーダルを開いてユーザーに選択してもらう
                setCandidates(results)
                setCandidateModalOpen(true)
                return
              }
            } else if (isValidBrawlTagFormat(cleanInput)) {
              // 0件かつ有効なタグ文字種に一致する場合のみタグ検索へフォールバック
              fellBackFromNameSearch = true
              const formattedTag = `#${normalizeBrawlTag(cleanInput)}`
              finalTag = formattedTag
              setPlayerTag(formattedTag)
            } else {
              setNoMatchNotice({ target: "player", query: rawInput })
              return
            }
          }
        } catch (searchError: unknown) {
          if ((searchError instanceof Error && searchError.name === "AbortError") || !isCurrent()) return
        }

        if (!searchSucceeded) {
          if (isValidBrawlTagFormat(cleanInput)) {
            fellBackFromNameSearch = true
            const formattedTag = `#${normalizeBrawlTag(cleanInput)}`
            finalTag = formattedTag
            setPlayerTag(formattedTag)
          } else {
            setErrorMsg(
              isEn
                ? `Search for "${rawInput}" failed. Please try again later or search with a player tag starting with #.`
                : `「${rawInput}」の検索に失敗しました。時間をおいて再試行するか、# から始まるプレイヤータグ（英数字）をお試しください。`
            )
            return
          }
        }
      } else {
        const formattedTag = `#${normalizeBrawlTag(cleanInput)}`
        finalTag = formattedTag
        setPlayerTag(formattedTag)
      }

      const cacheKey = normalizeBrawlTag(finalTag)
      if (!cacheKey) {
        setErrorMsg(isEn ? "Please enter a valid player tag." : "有効なプレイヤータグを入力してください。")
        return
      }
      setPlayerTag(`#${cacheKey}`)
      const cached = dashboardCacheRef.current[cacheKey]
      if (cached) {
        // キャッシュがあれば 0ms で即座に表示！
        setData(cached)
        setLoading(false)
      } else {
        setLoading(true)
        setData(null)
      }

      const res = await fetch(`${API_URL}/player/${encodeURIComponent(cacheKey)}/dashboard`, {
        signal: controller.signal
      })
      if (!isCurrent()) return
      if (!res.ok) {
        if (res.status === 404) {
          if (fellBackFromNameSearch) {
            setNoMatchNotice({ target: "player", query: rawInput })
          } else {
            setErrorMsg(
              isEn
                ? "Player tag not found. To search by player name later, first search with the # player tag shown on your in-game profile."
                : "そのプレイヤーIDは存在しません。プレイヤー名で検索したい場合は、まずゲーム内プロフィールに表示される # から始まるプレイヤータグ（英数字）で検索してください。"
            )
          }
        } else {
          const error: unknown = await res.json().catch(() => null)
          if (!isCurrent()) return
          const detail = error && typeof error === "object" && "detail" in error ? error.detail : null
          setErrorMsg(
            typeof detail === "string"
              ? detail
              : isEn
                ? "Failed to load player data."
                : "データの取得に失敗しました。"
          )
        }
        return
      }
      const result = await res.json() as DashboardData & { error?: string }
      if (!isCurrent()) return
      if (result.error) {
        setErrorMsg(result.error)
        return
      }
      dashboardCacheRef.current[cacheKey] = result
      setData(result)
      setAnalysisRevision(value => value + 1)
      if (result.profile?.name) {
        try {
          const saved = localStorage.getItem("burolabo_recent_searches")
          if (saved) {
            const parsed = JSON.parse(saved)
            if (Array.isArray(parsed)) {
              const targetTag = `#${cacheKey}`
              let updated = false
              const next = parsed.map((entry: { tag?: string; name?: string }) => {
                if (typeof entry?.tag === "string" && normalizeBrawlTag(entry.tag) === cacheKey && entry.name !== result.profile?.name) {
                  updated = true
                  return { ...entry, tag: targetTag, name: result.profile!.name }
                }
                return entry
              })
              if (updated) localStorage.setItem("burolabo_recent_searches", JSON.stringify(next))
            }
          }
        } catch {
          // ignore
        }
      }
      // URL を現在のタグで更新（useSearchParams 再発火による二重フェッチを防ぐため先に記録）
      if (stripLocalePrefix(window.location.pathname) === "/player") {
        appliedRouteTag.current = cacheKey
        window.history.replaceState(window.history.state, "", localizePath(`/player?tag=${encodeURIComponent(cacheKey)}`, locale))
      }
    } catch (error: unknown) {
      if ((error instanceof Error && error.name === "AbortError") || !isCurrent()) return
      console.error("Fetch error", error)
      setErrorMsg(isEn ? "A network error occurred." : "ネットワークエラーが発生しました。")
    } finally {
      if (reqId === activeSyncSeqRef.current) {
        setLoading(false)
      }
    }
  }

  const handleSyncClub = async (overrideTag?: string, options?: { isTag?: boolean }) => {
    const rawInput = (overrideTag !== undefined ? overrideTag : clubInput || "").trim()
    if (!rawInput) return

    activeSyncAbortRef.current?.abort()
    const controller = new AbortController()
    activeSyncAbortRef.current = controller
    const reqId = ++activeSyncSeqRef.current
    const isCurrent = () => reqId === activeSyncSeqRef.current && !controller.signal.aborted

    setShowClubSuggestions(false)
    setClubSuggestions([])
    setClubSuggestionState("idle")
    setErrorMsg(null)
    setNoMatchNotice(null)
    setData(null)
    setLoading(false)

    try {
      let finalTag = rawInput
      let fellBackFromClubNameSearch = false
      const cleanInput = rawInput.replace(/^#+/, "").trim()
      const treatAsTag = options?.isTag ?? (Boolean(overrideTag) || rawInput.startsWith("#"))

      if (!treatAsTag) {
        setLoadingClub(true)
        let searchSucceeded = false
        try {
          const searchRes = await fetch(`${API_URL}/club/search?q=${encodeURIComponent(rawInput)}`, {
            signal: controller.signal
          })
          if (!isCurrent()) return
          if (searchRes.ok) {
            searchSucceeded = true
            const results = await searchRes.json()
            if (!isCurrent()) return
            if (Array.isArray(results) && results.length > 0 && results[0]?.club_tag) {
              const formattedTag = `#${normalizeBrawlTag(String(results[0].club_tag))}`
              finalTag = formattedTag
              setClubInput(formattedTag)
            } else if (isValidBrawlTagFormat(cleanInput)) {
              fellBackFromClubNameSearch = true
              const formattedTag = `#${normalizeBrawlTag(cleanInput)}`
              finalTag = formattedTag
              setClubInput(formattedTag)
            } else {
              setNoMatchNotice({ target: "club", query: rawInput })
              return
            }
          }
        } catch (searchError: unknown) {
          if ((searchError instanceof Error && searchError.name === "AbortError") || !isCurrent()) return
        }

        if (!searchSucceeded) {
          if (isValidBrawlTagFormat(cleanInput)) {
            fellBackFromClubNameSearch = true
            const formattedTag = `#${normalizeBrawlTag(cleanInput)}`
            finalTag = formattedTag
            setClubInput(formattedTag)
          } else {
            setErrorMsg(
              isEn
                ? `Club search for "${rawInput}" failed. Please try again later or enter a club tag starting with #.`
                : `「${rawInput}」のクラブ検索に失敗しました。時間をおいて再試行するか、# から始まるクラブタグ（英数字）をお試しください。`
            )
            return
          }
        }
      } else {
        const formattedTag = `#${normalizeBrawlTag(cleanInput)}`
        finalTag = formattedTag
        setClubInput(formattedTag)
      }

      const cacheKey = normalizeBrawlTag(finalTag)
      if (!cacheKey) {
        setErrorMsg(isEn ? "Please enter a valid club tag." : "有効なクラブタグを入力してください。")
        return
      }
      setClubInput(`#${cacheKey}`)
      const cached = clubCacheRef.current[cacheKey]
      if (cached) {
        setClubData(cached)
        setLoadingClub(false)
      } else {
        setLoadingClub(true)
        setClubData(null)
      }

      const res = await fetch(`${API_URL}/club/${encodeURIComponent(cacheKey)}`, {
        signal: controller.signal
      })
      if (!isCurrent()) return
      if (!res.ok) {
        if (res.status === 404) {
          if (fellBackFromClubNameSearch) {
            setNoMatchNotice({ target: "club", query: rawInput })
          } else {
            setErrorMsg(
              isEn
                ? "Club not found. Please check your # club tag and try again."
                : "そのクラブは見つかりませんでした。# から始まるクラブタグ（英数字）をご確認ください。"
            )
          }
        } else {
          setErrorMsg(isEn ? "Failed to load club data." : "クラブデータの取得に失敗しました。")
        }
        return
      }
      const result = await res.json()
      if (!isCurrent()) return
      clubCacheRef.current[cacheKey] = result
      setClubData(result)
    } catch (error: unknown) {
      if ((error instanceof Error && error.name === "AbortError") || !isCurrent()) return
      console.error("Fetch club error", error)
      setErrorMsg(isEn ? "A network error occurred." : "ネットワークエラーが発生しました。")
    } finally {
      if (reqId === activeSyncSeqRef.current) {
        setLoadingClub(false)
      }
    }
  }

  return (
    <div className="arena-workspace arena-dashboard space-y-4 sm:space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Unified NEO-STARR Search Toolbar */}
      <section className="arena-player-toolbar relative z-40" ref={searchContainerRef} aria-label={isEn ? "Player and Club Search" : "プレイヤー・クラブ検索"}>
        <div className="relative flex-1 min-w-0 w-full md:max-w-xl">
          {searchMode === "player" ? (
            <div className="relative flex gap-2.5 sm:gap-3 w-full">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" aria-hidden="true" />
                <Input
                  ref={playerInputRef}
                  placeholder={isEn ? "Search by player tag (#...) or name" : "プレイヤータグ (#...) または 名前で検索"}
                  aria-label={isEn ? "Player tag or name" : "プレイヤータグまたは名前"}
                  value={playerTag}
                  onChange={(e) => {
                    setPlayerTag(e.target.value)
                    setErrorMsg(null)
                    setNoMatchNotice(null)
                    if (shouldQueryNameSuggestions(e.target.value)) setShowSuggestions(true)
                  }}
                  onCompositionEnd={(e) => {
                    const val = e.currentTarget.value
                    setPlayerTag(val)
                    setErrorMsg(null)
                    setNoMatchNotice(null)
                    if (shouldQueryNameSuggestions(val)) setShowSuggestions(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                      setShowSuggestions(false)
                      handleSync()
                    }
                  }}
                  onFocus={() => {
                    if (shouldQueryNameSuggestions(playerTag) && (suggestions.length > 0 || suggestionState === "empty")) {
                      setShowSuggestions(true)
                    }
                  }}
                  className="pl-9"
                />
              </div>
              <Button onClick={() => handleSync()} disabled={loading} className="shrink-0 px-4 sm:px-7 min-h-11">
                {loading ? (isEn ? "Loading..." : "取得中...") : (
                  <>
                    <Search className="w-4 h-4 mr-1.5" />
                    {isEn ? "Search" : "検索"}
                  </>
                )}
              </Button>

              {/* プレイヤーサジェストドロップダウン */}
              {shouldShowSuggestionPanel(showSuggestions, suggestionState, suggestions.length, playerTag) && (
                <div className="absolute top-full left-0 w-full max-w-full mt-2 bg-[#141f3d] text-card-foreground border border-white/15 rounded-xl shadow-2xl z-[100] max-h-96 overflow-y-auto backdrop-blur-md">
                  {suggestionState === "searching" ? (
                    <div className="p-3 text-sm text-muted-foreground text-center animate-pulse">
                      {isEn ? "Searching..." : "検索中..."}
                    </div>
                  ) : suggestionState === "empty" ? (
                    <SuggestionEmptyGuidance
                      target="player"
                      query={playerTag}
                      onSwitchToTag={() => focusTagSearchInput("player")}
                    />
                  ) : (
                    <>
                      <ul className="py-1">
                        {suggestions.map((p, idx) => (
                          <li
                            key={idx}
                            className="px-3 sm:px-4 py-3 min-h-14 text-sm hover:bg-white/10 cursor-pointer flex gap-3 sm:gap-3.5 items-center transition-colors border-b border-white/10 last:border-b-0"
                            onClick={() => {
                              const tag = p.player_tag.startsWith("#") ? p.player_tag : `#${p.player_tag}`
                              setShowSuggestions(false)
                              setSuggestions([])
                              setSuggestionState("idle")
                              setPlayerTag(tag)
                              handleSync(tag)
                            }}
                          >
                            <Avatar className="w-10 h-10 border border-white/20 shrink-0 shadow-sm">
                              <AvatarImage src={`https://cdn.brawlify.com/profile-icons/regular/${p.icon_id || 28000000}.png`} />
                              <AvatarFallback className="bg-primary/10"><User className="w-5 h-5 text-primary/70" /></AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col gap-1 w-full overflow-hidden">
                              <div className="flex items-center gap-2">
                                <span className="font-bold truncate text-base text-white">{p.name}</span>
                                <Badge variant="secondary" className="text-[10px] font-mono tabular-nums bg-white/10 text-[#ffe359] border-white/15 shrink-0">#{p.player_tag.replace(/^#+/, "")}</Badge>
                              </div>
                              <div className="flex items-center gap-3 text-xs font-medium tabular-nums">
                                <span className="flex items-center gap-1 text-[#ffce00] font-bold">
                                  <Trophy className="w-3.5 h-3.5" />
                                  {p.trophies != null ? p.trophies.toLocaleString(numLocale) : 0}
                                </span>
                                {p.highest_trophies != null && p.highest_trophies > 0 && (
                                  <span className="flex items-center gap-1 text-muted-foreground whitespace-nowrap">
                                    {isEn ? "Best: " : "最高: "}{p.highest_trophies.toLocaleString(numLocale)}
                                  </span>
                                )}
                              </div>
                            </div>
                            {p.highest_ranked_rank > 0 && (() => {
                              const rank = getRankImage(p.highest_ranked_rank, locale)
                              if (!rank) return null
                              return (
                                <div className="shrink-0 flex items-center justify-center bg-white/5 rounded-full p-1" title={rank.name}>
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={rank.url}
                                    alt={rank.name}
                                    className="w-8 h-8 object-contain drop-shadow-md"
                                    onError={(e) => { e.currentTarget.style.display = "none" }}
                                  />
                                </div>
                              )
                            })()}
                          </li>
                        ))}
                      </ul>
                      <SearchTagHintFooter target="player" />
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="relative flex gap-2.5 sm:gap-3 w-full">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none" aria-hidden="true" />
                <Input
                  ref={clubInputRef}
                  placeholder={isEn ? "Club name or tag (#CLUB123)" : "クラブ名 または タグ(#CLUB123)"}
                  aria-label={isEn ? "Club name or tag" : "クラブ名またはタグ"}
                  value={clubInput}
                  onChange={(e) => {
                    setClubInput(e.target.value)
                    setErrorMsg(null)
                    setNoMatchNotice(null)
                    if (shouldQueryNameSuggestions(e.target.value)) setShowClubSuggestions(true)
                  }}
                  onCompositionEnd={(e) => {
                    const val = e.currentTarget.value
                    setClubInput(val)
                    setErrorMsg(null)
                    setNoMatchNotice(null)
                    if (shouldQueryNameSuggestions(val)) setShowClubSuggestions(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                      setShowClubSuggestions(false)
                      handleSyncClub()
                    }
                  }}
                  onFocus={() => {
                    if (shouldQueryNameSuggestions(clubInput) && (clubSuggestions.length > 0 || clubSuggestionState === "empty")) {
                      setShowClubSuggestions(true)
                    }
                  }}
                  className="pl-9"
                />
              </div>
              <Button onClick={() => handleSyncClub()} disabled={loadingClub} className="shrink-0 px-4 sm:px-7 min-h-11">
                {loadingClub ? (isEn ? "Searching..." : "検索中...") : (
                  <>
                    <Search className="w-4 h-4 mr-1.5" />
                    {isEn ? "Search" : "検索"}
                  </>
                )}
              </Button>

              {/* クラブサジェストドロップダウン */}
              {shouldShowSuggestionPanel(showClubSuggestions, clubSuggestionState, clubSuggestions.length, clubInput) && (
                <div className="absolute top-full left-0 w-full max-w-full mt-2 bg-[#141f3d] text-card-foreground border border-white/15 rounded-xl shadow-2xl z-[100] max-h-96 overflow-y-auto backdrop-blur-md">
                  {clubSuggestionState === "searching" ? (
                    <div className="p-3 text-sm text-muted-foreground text-center animate-pulse">
                      {isEn ? "Searching..." : "検索中..."}
                    </div>
                  ) : clubSuggestionState === "empty" ? (
                    <SuggestionEmptyGuidance
                      target="club"
                      query={clubInput}
                      onSwitchToTag={() => focusTagSearchInput("club")}
                    />
                  ) : (
                    <>
                      <ul className="py-1">
                        {clubSuggestions.map((c, idx) => (
                          <li
                            key={idx}
                            className="px-3 sm:px-4 py-3 min-h-14 text-sm hover:bg-white/10 cursor-pointer flex gap-3 sm:gap-3.5 items-center transition-colors border-b border-white/10 last:border-b-0"
                            onClick={() => {
                              const tag = c.club_tag.startsWith("#") ? c.club_tag : `#${c.club_tag}`
                              setShowClubSuggestions(false)
                              setClubSuggestions([])
                              setClubSuggestionState("idle")
                              setClubInput(tag)
                              handleSyncClub(tag)
                            }}
                          >
                            <Avatar className="w-10 h-10 border border-white/20 shrink-0 shadow-sm bg-primary/10">
                              <AvatarImage src={`https://cdn.brawlify.com/club-badges/regular/${c.badge_id || 16000000}.png`} />
                              <AvatarFallback className="bg-primary/10"><Building2 className="w-5 h-5 text-primary" /></AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col gap-1 w-full overflow-hidden">
                              <div className="flex items-center gap-2">
                                <span className="font-bold truncate text-base text-white">{c.name}</span>
                                <Badge variant="secondary" className="text-[10px] font-mono tabular-nums bg-white/10 text-[#ffe359] border-white/15 shrink-0">#{c.club_tag.replace(/^#+/, "")}</Badge>
                              </div>
                              <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground tabular-nums">
                                <span className="flex items-center gap-1 text-[#ffce00] font-bold">
                                  <Trophy className="w-3.5 h-3.5" />
                                  {c.trophies ? c.trophies.toLocaleString(numLocale) : 0}
                                </span>
                                <span>{isEn ? "Required: " : "必要: "}{c.required_trophies ? c.required_trophies.toLocaleString(numLocale) : 0} 🏆</span>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                      <SearchTagHintFooter target="club" />
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="arena-tier-seg-group shrink-0" role="tablist" aria-label={isEn ? "Search mode" : "検索対象切替"}>
          <button
            type="button"
            role="tab"
            aria-selected={searchMode === "player"}
            className={`arena-tier-seg-btn inline-flex items-center gap-1.5${searchMode === "player" ? " is-active" : ""}`}
            onClick={() => {
              setSearchMode("player")
              setErrorMsg(null)
              setNoMatchNotice(null)
              setShowClubSuggestions(false)
            }}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{isEn ? "Player Stats" : "プレイヤー戦績"}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={searchMode === "club"}
            className={`arena-tier-seg-btn inline-flex items-center gap-1.5${searchMode === "club" ? " is-active" : ""}`}
            onClick={() => {
              setSearchMode("club")
              setErrorMsg(null)
              setNoMatchNotice(null)
              setShowSuggestions(false)
            }}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{isEn ? "Club Lookup" : "クラブ分析"}</span>
          </button>
        </div>
      </section>

      {errorMsg && (
        <div role="alert" className="p-4 rounded-xl bg-destructive/15 text-destructive font-medium border border-destructive/30 animate-in fade-in zoom-in duration-300">
          {errorMsg}
        </div>
      )}

      {noMatchNotice && !errorMsg && (
        <SearchNoMatchNotice
          target={noMatchNotice.target}
          query={noMatchNotice.query}
          onSwitchToTag={() => focusTagSearchInput(noMatchNotice.target)}
        />
      )}

      {/* クラブ詳細表示カード */}
      {clubData && !errorMsg && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <section className="arena-trophy-banner">
            <div className="arena-player-identity">
              <Avatar className="w-16 h-16 sm:w-20 sm:h-20 border-2 border-[#ffce00]/40 shadow-xl bg-purple-500/15 shrink-0">
                <AvatarImage src={`https://cdn.brawlify.com/club-badges/regular/${clubData.badge_id || 16000000}.png`} />
                <AvatarFallback className="bg-purple-500/20 text-purple-300 text-2xl font-bold"><Building2 className="w-9 h-9" /></AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white truncate">{clubData.name}</h2>
                  <Badge variant="outline" className="font-mono text-xs tabular-nums border-white/20 text-[#ffe359]">#{clubData.club_tag}</Badge>
                </div>
              </div>
            </div>

            <div className="arena-kpi-strip">
              <div className="arena-kpi-box">
                <span className="text-[11px] font-semibold text-[#b6c5e2] flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-[#ffce00]" /> {isEn ? "Total Trophies" : "総トロフィー"}
                </span>
                <strong className="mt-1 block text-xl sm:text-2xl font-black text-[#ffce00] tabular-nums">
                  {clubData.trophies?.toLocaleString(numLocale) ?? "—"}
                </strong>
              </div>
              <div className="arena-kpi-box">
                <span className="text-[11px] font-semibold text-[#b6c5e2] flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#7dd3fc]" /> {isEn ? "Members" : "メンバー数"}
                </span>
                <strong className="mt-1 block text-xl sm:text-2xl font-black text-white tabular-nums">
                  {clubData.members?.length || 0} / 30
                </strong>
              </div>
              <div className="arena-kpi-box">
                <span className="text-[11px] font-semibold text-[#b6c5e2] block">{isEn ? "Required Trophies" : "必要トロフィー"}</span>
                <strong className="mt-1 block text-xl sm:text-2xl font-black text-[#cbd5e1] tabular-nums">
                  {clubData.required_trophies?.toLocaleString(numLocale) ?? "—"}
                </strong>
              </div>
            </div>
          </section>

          <Card className="border-white/10">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" /> {isEn ? "Club Members" : "所属メンバー一覧"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {clubData.members && clubData.members.length > 0 ? (
                  clubData.members.map((m: any, idx: number) => (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => {
                        setSearchMode("player")
                        setPlayerTag(m.tag)
                        handleSync(m.tag)
                      }}
                      className="flex items-center gap-3 p-3 rounded-xl bg-[rgba(12,19,38,0.85)] hover:bg-[rgba(24,36,70,0.9)] border border-white/10 hover:border-[#ffce00]/50 transition-all cursor-pointer group text-left min-w-0"
                    >
                      <Avatar className="w-10 h-10 border border-white/15 shrink-0 group-hover:scale-105 transition-transform">
                        <AvatarImage src={`https://cdn.brawlify.com/profile-icons/regular/${m.icon?.id || m.icon_id || 28000000}.png`} />
                        <AvatarFallback className="bg-primary/10 font-bold"><User className="w-5 h-5 text-primary/70" /></AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col overflow-hidden min-w-0 flex-1">
                        <span className="font-bold text-sm truncate text-white group-hover:text-[#ffce00] transition-colors" title={m.name}>{m.name}</span>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 tabular-nums">
                          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/10 text-[#cbd5e1]">{translateRole(m.role, locale)}</span>
                          <span className="font-mono text-[#ffce00] font-bold">{m.trophies?.toLocaleString(numLocale)} 🏆</span>
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="col-span-full py-8 text-center text-muted-foreground">
                    {isEn ? "No club member information found." : "メンバー情報が見つかりませんでした。"}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {data && !errorMsg && (
        <div className="space-y-4 sm:space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500 mt-3">
          {data.source === "saved" && (
            <p role="status" className="rounded-xl border border-primary/25 bg-primary/10 p-3.5 text-sm">
              {isEn
                ? "Live stats could not be retrieved, so your last saved profile and match history are shown."
                : "最新の戦績を取得できなかったため、保存済みのプロフィールと戦績を表示しています。"}
            </p>
          )}
          {data.profile && (
            /* Compact NEO-STARR Player Hero with Integrated Auto-Sync */
            <div className="arena-player-hero">
              <section className="arena-trophy-banner" aria-label={isEn ? "Player Profile" : "プレイヤープロフィール"}>
                <div className="arena-player-identity">
                  <Avatar className="w-14 h-14 sm:w-16 sm:h-16 border-2 border-[#ffce00]/45 shadow-xl shrink-0">
                    <AvatarImage src={`https://cdn.brawlify.com/profile-icons/regular/${data.profile?.icon_id || 28000000}.png`} />
                    <AvatarFallback className="bg-primary/10 text-xl font-bold"><User className="w-8 h-8 text-primary/70" /></AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white truncate">{data.profile?.name}</h2>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/10 border border-white/15 text-[#cbd5e1] tabular-nums">
                        {data.player_tag}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      {data.source !== "saved" && (() => {
                        const hasClub = Boolean(data.profile?.club_name && data.profile.club_name !== "No Club" && data.profile.club_name !== "クラブ未所属")
                        if (hasClub) {
                          return (
                            <button
                              type="button"
                              className="text-xs min-h-8 px-3 py-1 rounded-full font-semibold transition-all inline-flex items-center gap-1.5 bg-purple-500/15 text-purple-200 border border-purple-400/30 hover:bg-purple-500/25 hover:border-purple-300/60"
                              onClick={() => {
                                const clubTag = (data.profile?.club_tag || "").trim()
                                const clubName = (data.profile?.club_name || "").trim()
                                const target = clubTag || clubName
                                if (!target) return
                                setSearchMode("club")
                                setClubInput(target)
                                handleSyncClub(target, { isTag: Boolean(clubTag) })
                              }}
                              title={isEn ? "Click to view club details" : "クリックしてクラブ詳細を表示"}
                            >
                              <Building2 className="w-3.5 h-3.5" />
                              <span>{data.profile?.club_name} →</span>
                            </button>
                          )
                        }
                        return (
                          <span className="text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1.5 bg-white/10 text-[#b6c5e2]">
                            <Building2 className="w-3.5 h-3.5" />
                            <span>{isEn ? "No Club" : "クラブ未所属"}</span>
                          </span>
                        )
                      })()}
                      <PlayerAutoSync
                        compact
                        key={`auto-sync-${data.player_tag}`}
                        playerTag={data.player_tag}
                        onCollected={() => setAnalysisRevision(value => value + 1)}
                      />
                    </div>
                  </div>
                </div>

                <div className="arena-kpi-strip">
                  <div className="arena-kpi-box">
                    <span className="text-[11px] font-semibold text-[#b6c5e2] flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5 text-[#ffce00]" /> {isEn ? "Current Trophies" : "現在トロフィー"}
                    </span>
                    <strong className="mt-0.5 block text-lg sm:text-xl font-black text-[#ffce00] tabular-nums">
                      {data.profile?.trophies?.toLocaleString(numLocale) ?? "—"}
                    </strong>
                  </div>
                  <div className="arena-kpi-box">
                    <span className="text-[11px] font-semibold text-[#b6c5e2] block">{isEn ? "Highest Trophies" : "最高トロフィー"}</span>
                    <strong className="mt-0.5 block text-lg sm:text-xl font-black text-white tabular-nums">
                      {data.profile?.highest_trophies?.toLocaleString(numLocale) ?? "—"}
                    </strong>
                  </div>
                  <div className="arena-kpi-box">
                    <span className="text-[11px] font-semibold text-[#b6c5e2] block">{isEn ? "3v3 Victories" : "3v3 勝利数"}</span>
                    <strong className="mt-0.5 block text-lg sm:text-xl font-black text-[#7dd3fc] tabular-nums">
                      {data.profile?.["3v3_victories"]?.toLocaleString(numLocale) ?? "—"}
                    </strong>
                  </div>
                  <div className="arena-kpi-box">
                    <span className="text-[11px] font-semibold text-[#b6c5e2] block">{isEn ? "Level" : "レベル"}</span>
                    <strong className="mt-0.5 block text-lg sm:text-xl font-black text-[#34d399] tabular-nums">
                      {data.profile?.level != null ? `Lv.${data.profile.level}` : "—"}
                    </strong>
                  </div>
                </div>
              </section>

              {data.profile?.ranked_elo ? (
                <aside className="arena-rank-pedestal" aria-label={isEn ? "Ranked Tier" : "ガチバトルランク"}>
                  {(() => {
                    const rankInfo = data.profile.ranked_rank > 0 ? getRankImage(data.profile.ranked_rank, locale) : null
                    return (
                      <>
                        <div className="arena-rank-emblem-box relative">
                          {rankInfo ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={rankInfo.url}
                                alt={rankInfo.name}
                                className="w-full h-full object-contain"
                                onError={(e) => { e.currentTarget.style.display = "none" }}
                              />
                              {rankInfo.tier && (
                                <div className="absolute -bottom-1 -right-1 bg-[#090e1d]/95 px-1.5 py-0.5 rounded text-[11px] font-black text-[#ffce00] border border-[#ffce00]/40 shadow-md leading-none tabular-nums">
                                  {rankInfo.tier}
                                </div>
                              )}
                            </>
                          ) : (
                            <Swords className="w-8 h-8 text-[#a855f7]" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono uppercase tracking-widest text-[#b6c5e2]">RANKED EMBLEM</div>
                          <div className="text-base font-extrabold text-white mt-0.5">
                            {rankInfo ? `${rankInfo.name}${rankInfo.tier ? ` ${rankInfo.tier}` : ""}` : (isEn ? "Ranked" : "ガチバトル")}
                          </div>
                          <div className="text-2xl sm:text-3xl font-black text-[#ffce00] tabular-nums leading-tight mt-0.5">
                            {data.profile.ranked_elo.toLocaleString(numLocale)}
                            <span className="text-xs font-mono text-[#b6c5e2] ml-1.5">ELO</span>
                          </div>
                          <div className="text-xs text-[#94a3b8] tabular-nums mt-0.5">
                            {isEn ? "Best: " : "最高: "}{data.profile.highest_ranked_elo != null ? data.profile.highest_ranked_elo.toLocaleString(numLocale) : 0}
                          </div>
                        </div>
                      </>
                    )
                  })()}
                </aside>
              ) : (
                <aside className="arena-rank-pedestal" aria-label={isEn ? "Trophy Summary" : "トロフィーサマリー"}>
                  <div className="arena-rank-emblem-box">
                    <Trophy className="w-8 h-8 text-[#ffce00]" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-[#b6c5e2]">TROPHY SUMMARY</div>
                    <div className="text-base font-extrabold text-white mt-0.5">{isEn ? "All-Time Best" : "キャリア最高記録"}</div>
                    <div className="text-2xl sm:text-3xl font-black text-[#ffce00] tabular-nums leading-tight mt-0.5">
                      {data.profile?.highest_trophies?.toLocaleString(numLocale) ?? "—"}
                    </div>
                    <div className="text-xs text-[#94a3b8] tabular-nums mt-0.5">
                      {isEn ? "3v3 Wins: " : "3v3勝利: "}{data.profile?.["3v3_victories"]?.toLocaleString(numLocale) ?? "—"}
                    </div>
                  </div>
                </aside>
              )}
            </div>
          )}

          {/* Unified Single-Layer Cockpit Workspace Tab Bar */}
          <nav ref={dashboardNavRef} className="arena-dash-nav" aria-label={isEn ? "Dashboard view switcher" : "ダッシュボード表示切替"}>
            <div className="arena-dash-tablist arena-hscroll-fade" role="tablist" aria-label={isEn ? "Stats sections" : "戦績セクション"}>
              {([
                { id: "summary", label: isEn ? "Summary" : "サマリー", Icon: Sparkles, count: null },
                { id: "battles", label: isEn ? "Battle Log" : "バトル履歴", Icon: Swords, count: data.recent_battles?.length ?? 0 },
                { id: "brawlers", label: isEn ? "Brawlers" : "キャラ別", Icon: Trophy, count: analysisMeta.brawlerCount || null },
                { id: "modes", label: isEn ? "Modes & Maps" : "モード・マップ", Icon: MapPin, count: null },
                { id: "pairs", label: isEn ? "Synergy" : "相性", Icon: Users, count: null },
                { id: "roster", label: isEn ? "Roster" : "所持キャラ", Icon: Zap, count: data.brawlers?.length ?? 0 },
              ] as const).map(({ id, label, Icon, count }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  onClick={() => setActiveTab(id)}
                  className={`arena-dash-tab${activeTab === id ? " is-active" : ""}`}
                >
                  <Icon aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                  {count !== null && count > 0 && (
                    <span className="arena-dash-tab-count tabular-nums">{count}</span>
                  )}
                </button>
              ))}
            </div>

            {activeTab !== "battles" && activeTab !== "roster" && (
              <div className="arena-dash-scope-controls">
                <div className="arena-tier-seg-group arena-dash-period-seg" role="group" aria-label={isEn ? "Analysis window" : "分析期間"}>
                  {([
                    ["7", isEn ? "7d" : "7日"],
                    ["30", isEn ? "30d" : "30日"],
                    ["60", isEn ? "60d" : "60日"],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={analysisDays === value}
                      onClick={() => setAnalysisDays(value)}
                      className={`arena-tier-seg-btn${analysisDays === value ? " is-active" : ""}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <Select
                  items={[
                    { value: "all", label: isEn ? "All Matches" : "全マッチ" },
                    { value: "normal", label: isEn ? "Trophy" : "通常マッチ" },
                    { value: "gachi", label: isEn ? "Ranked" : "ガチバトル" },
                  ]}
                  value={analysisType}
                  onValueChange={(val) => { if (val !== null) setAnalysisType(val) }}
                >
                  <SelectTrigger aria-label={isEn ? "Match type" : "試合種別"} className="min-w-[136px] sm:min-w-0 sm:w-[120px] border-white/15 bg-[rgba(9,14,29,0.85)] text-xs font-bold text-foreground data-[size=default]:h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{isEn ? "All Matches" : "全マッチ"}</SelectItem>
                    <SelectItem value="normal">{isEn ? "Trophy" : "通常マッチ"}</SelectItem>
                    <SelectItem value="gachi">{isEn ? "Ranked" : "ガチバトル"}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </nav>

          {/* Analytics Tabs (Summary / Brawlers / Modes / Pairs) */}
          <PlayerAnalysis
            key={data.player_tag}
            playerTag={data.player_tag}
            revision={analysisRevision}
            activeTab={activeTab}
            days={analysisDays}
            matchType={analysisType}
            recentBattles={data.recent_battles || []}
            onNavigateTab={handleNavigateTab}
            onOpenBattles={() => {
              setBattleTab(analysisType === "gachi" ? "ranked" : analysisType === "normal" ? "normal" : "all")
              setResultFilter("all")
              setModeFilter("all")
              setShowAllBattles(false)
              pendingTabScrollRef.current = true
              setActiveTab("battles")
            }}
            onSummaryMeta={setAnalysisMeta}
          />

          {/* Battle Log Tab (Expandable Compact Rows, NO Nested Scrollbar, Localized Mode Select) */}
          {activeTab === "battles" && (
            <section aria-label={isEn ? "Recent Battle Log" : "直近のバトル履歴"} className="space-y-4">
              {data.recent_battles && data.recent_battles.length > 0 ? (() => {
                const uniqueModes = Array.from(new Set(data.recent_battles.map((b: any) => b.mode).filter(Boolean))) as string[]
                const modeFilterItems = [
                  { value: "all", label: isEn ? "All Modes" : "全モード" },
                  ...uniqueModes.map((m) => ({ value: m, label: translateMode(m, locale) })),
                ]
                const filteredBattles = data.recent_battles.filter((b: any) => {
                  if (battleTab === "ranked" && b.type !== "soloRanked" && b.type !== "teamRanked") return false
                  if (battleTab === "friendly" && b.type !== "friendly") return false
                  if (battleTab === "normal" && (b.type === "friendly" || b.type === "soloRanked" || b.type === "teamRanked")) return false
                  if (resultFilter === "victory" && b.result !== "victory") return false
                  if (resultFilter === "defeat" && b.result !== "defeat") return false
                  if (modeFilter !== "all" && b.mode !== modeFilter) return false
                  return true
                })
                const visibleBattles = showAllBattles ? filteredBattles : filteredBattles.slice(0, 15)

                return <>
                  <div className="arena-dash-battle-bar">
                    <div className="arena-tier-seg-group arena-hscroll-fade" role="group" aria-label={isEn ? "Match type" : "マッチ種別"}>
                      {([
                        ["all", isEn ? "All" : "すべて"],
                        ["normal", isEn ? "Trophy" : "通常マッチ"],
                        ["ranked", isEn ? "Ranked" : "ガチバトル"],
                        ["friendly", isEn ? "Friendly" : "フレンド"],
                      ] as const).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          aria-pressed={battleTab === val}
                          onClick={() => setBattleTab(val)}
                          className={`arena-tier-seg-btn${battleTab === val ? " is-active" : ""}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="arena-tier-seg-group" role="group" aria-label={isEn ? "Result filter" : "勝敗絞り込み"}>
                        {([
                          ["all", isEn ? "All Results" : "全結果"],
                          ["victory", isEn ? "Wins" : "勝利のみ"],
                          ["defeat", isEn ? "Losses" : "敗北のみ"],
                        ] as const).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            aria-pressed={resultFilter === val}
                            onClick={() => setResultFilter(val)}
                            className={`arena-tier-seg-btn${resultFilter === val ? " is-active" : ""}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {uniqueModes.length > 0 && (
                        <Select items={modeFilterItems} value={modeFilter} onValueChange={(val) => setModeFilter(val || "all")}>
                          <SelectTrigger aria-label={isEn ? "Filter by mode" : "モード絞り込み"} className="w-full sm:w-[164px] border-white/15 bg-[rgba(9,14,29,0.85)] text-xs font-bold text-foreground data-[size=default]:h-10">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {modeFilterItems.map((item) => (
                              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  </div>

                  {filteredBattles.length === 0 ? (
                    <div className="arena-dash-panel py-10 text-center text-sm text-muted-foreground">
                      {isEn ? "No battles match these filters." : "このカテゴリーのバトル履歴はありません。"}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {visibleBattles.map((battle: any, i: number) => {
                        const rowKey = `${battle.time || "t"}-${battle.hero || "h"}-${i}`
                        const isOpen = data.source !== "saved" && (expandedBattles[rowKey] ?? (i === 0))
                        const mainBInfo = getBrawlerInfo(battle.hero, locale)
                        const isRanked = battle.type === "soloRanked" || battle.type === "teamRanked"
                        const isFriendly = battle.type === "friendly"
                        const resultTone = battle.result === "victory" ? "is-win" : battle.result === "defeat" ? "is-loss" : "is-draw"
                        const resultLabel = battle.result === "victory"
                          ? (isEn ? "Victory" : "勝利")
                          : battle.result === "defeat"
                            ? (isEn ? "Defeat" : "敗北")
                            : (isEn ? "Draw" : "引き分け")

                        let scoreDisplay = null
                        if (isRanked) {
                          scoreDisplay = (
                            <span className="font-extrabold text-xs sm:text-sm text-purple-300 px-2 py-0.5 bg-purple-500/15 rounded-md border border-purple-400/25 whitespace-nowrap">
                              {isEn ? "Ranked" : "ランク戦"}
                            </span>
                          )
                        } else if (isFriendly) {
                          scoreDisplay = (
                            <span className="font-bold text-xs sm:text-sm text-slate-400 whitespace-nowrap">
                              {isEn ? "Friendly" : "フレンド"}
                            </span>
                          )
                        } else if (typeof battle.trophy_change === "number") {
                          scoreDisplay = (
                            <span className={`font-black text-sm sm:text-base whitespace-nowrap ${battle.trophy_change > 0 ? "text-emerald-400" : battle.trophy_change < 0 ? "text-rose-400" : "text-muted-foreground"}`}>
                              {battle.trophy_change > 0 ? "+" : ""}{battle.trophy_change} 🏆
                            </span>
                          )
                        } else {
                          scoreDisplay = <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">—</span>
                        }

                        const enemyFlat = Array.isArray(battle.opponent_teams)
                          ? battle.opponent_teams.flat().slice(0, 3)
                          : []

                        return (
                          <article key={rowKey} className={`arena-battle-row ${resultTone}${isOpen ? " is-open" : ""}`}>
                            <button
                              type="button"
                              aria-expanded={data.source !== "saved" ? isOpen : undefined}
                              disabled={data.source === "saved"}
                              onClick={() => setExpandedBattles(prev => ({ ...prev, [rowKey]: !isOpen }))}
                              className="arena-battle-summary"
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <Avatar className="w-10 h-10 shrink-0 rounded-xl border border-white/20 shadow-sm">
                                  <AvatarImage src={mainBInfo.imageUrl} />
                                  <AvatarFallback className="bg-primary/10"><User className="w-5 h-5 text-primary/70" /></AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                    <span className={`arena-dash-pill ${resultTone}`}>{resultLabel}</span>
                                    <span className="font-extrabold text-sm text-white truncate">{mainBInfo.name}</span>
                                    <span className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">{formatBattleTime(battle.time, locale)}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1 min-w-0">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={getModeIconUrl(battle.mode)} alt="" className="w-4 h-4 object-contain shrink-0" onError={(e) => { e.currentTarget.style.display = "none" }} />
                                    <span className="font-semibold text-slate-200 whitespace-nowrap shrink-0">{translateMode(battle.mode, locale)}</span>
                                    <span className="opacity-40 shrink-0">·</span>
                                    <span className="truncate">{translateMap(battle.map, locale)}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                                {data.source !== "saved" && Array.isArray(battle.my_team) && battle.my_team.length > 0 && (
                                  <div className="arena-battle-minicomp" aria-hidden="true">
                                    {battle.my_team.slice(0, 3).map((p: any, idx: number) => (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img key={`m-${idx}`} src={getBrawlerInfo(p.brawler, locale).imageUrl} alt="" className="w-6 h-6 rounded-md object-cover border border-white/15" />
                                    ))}
                                    <span className="text-[10px] font-black text-muted-foreground px-0.5">VS</span>
                                    {enemyFlat.map((p: any, idx: number) => (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img key={`e-${idx}`} src={getBrawlerInfo(p.brawler, locale).imageUrl} alt="" className="w-6 h-6 rounded-md object-cover border border-rose-400/25" />
                                    ))}
                                  </div>
                                )}
                                <div className="min-w-[64px] text-right">{scoreDisplay}</div>
                                {data.source !== "saved" && (
                                  <ChevronDown aria-hidden="true" className={`w-4 h-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                                )}
                              </div>
                            </button>

                            {isOpen && (
                              <div className="arena-battle-detail">
                                <div className="space-y-2">
                                  <p className="text-xs font-bold text-[#7dd3fc] tracking-wider border-b border-white/10 pb-1.5 flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-[#38bdf8]" />
                                    {isEn ? "Your Team" : "味方チーム"}
                                  </p>
                                  <div className="flex flex-col gap-1.5">
                                    {battle.my_team && battle.my_team.map((p: any, idx: number) => {
                                      const bInfo = getBrawlerInfo(p.brawler, locale)
                                      const participantTag = typeof p.tag === "string" ? p.tag.trim() : ""
                                      const isMe = Boolean(participantTag) && participantTag.replace(/^#+/, "").toUpperCase().replace(/O/g, "0") === data.player_tag.replace(/^#+/, "").toUpperCase().replace(/O/g, "0")
                                      return (
                                        <div
                                          key={idx}
                                          onClick={participantTag ? () => handleSync(participantTag) : undefined}
                                          className={`flex items-center gap-2.5 p-1.5 rounded-xl transition-colors group ${participantTag ? "cursor-pointer" : "cursor-default"} ${isMe ? "bg-[#ffce00]/12 border border-[#ffce00]/35" : participantTag ? "hover:bg-white/5 border border-transparent" : "border border-transparent"}`}
                                        >
                                          <Avatar className={`w-8 h-8 shrink-0 ${isMe ? "border border-[#ffce00]" : "border border-white/15"}`}>
                                            <AvatarImage src={bInfo.imageUrl} />
                                            <AvatarFallback className="bg-primary/10"><User className="w-4 h-4 text-primary/70" /></AvatarFallback>
                                          </Avatar>
                                          <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
                                            <span className={`text-xs sm:text-sm truncate font-bold ${isMe ? "text-[#ffce00]" : "text-foreground/95"}`} title={p.name}>
                                              {p.name}
                                            </span>
                                            <span className="text-[11px] text-muted-foreground font-medium">{bInfo.name}</span>
                                          </div>
                                        </div>
                                      )
                                    })}
                                  </div>
                                </div>

                                <div className="space-y-2 border-t sm:border-t-0 sm:border-l border-white/10 pt-3 sm:pt-0 sm:pl-4">
                                  <p className="text-xs font-bold text-[#fda4af] tracking-wider border-b border-white/10 pb-1.5 flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-[#fb7185]" />
                                    {isEn ? "Opponents" : "相手チーム"}
                                  </p>
                                  <div className="flex flex-col gap-1.5">
                                    {battle.opponent_teams && battle.opponent_teams.map((team: any, t_idx: number) => (
                                      <div key={t_idx} className="space-y-1.5">
                                        {Array.isArray(team) && team.map((p: any, idx: number) => {
                                          const bInfo = getBrawlerInfo(p.brawler, locale)
                                          const participantTag = typeof p.tag === "string" ? p.tag.trim() : ""
                                          return (
                                            <div
                                              key={`${t_idx}-${idx}`}
                                              onClick={participantTag ? () => handleSync(participantTag) : undefined}
                                              className={`flex items-center gap-2.5 p-1.5 rounded-xl transition-colors group border border-transparent ${participantTag ? "hover:bg-white/5 cursor-pointer" : "cursor-default"}`}
                                            >
                                              <Avatar className="w-8 h-8 shrink-0 border border-rose-400/30">
                                                <AvatarImage src={bInfo.imageUrl} />
                                                <AvatarFallback className="bg-destructive/10"><User className="w-4 h-4 text-destructive/70" /></AvatarFallback>
                                              </Avatar>
                                              <div className="flex flex-col min-w-0 flex-1 overflow-hidden">
                                                <span className="text-xs sm:text-sm truncate font-bold text-foreground/95" title={p.name}>{p.name}</span>
                                                <span className="text-[11px] text-muted-foreground font-medium">{bInfo.name}</span>
                                              </div>
                                            </div>
                                          )
                                        })}
                                        {t_idx < battle.opponent_teams.length - 1 && <Separator className="my-1.5 opacity-40 bg-destructive/30" />}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )}
                          </article>
                        )
                      })}

                      {filteredBattles.length > 15 && (
                        <div className="pt-1 text-center">
                          <Button variant="outline" size="sm" onClick={() => setShowAllBattles(v => !v)}>
                            {showAllBattles
                              ? (isEn ? "Show latest 15" : "最新15件に戻す")
                              : (isEn ? `Show ${filteredBattles.length - 15} more` : `残り${filteredBattles.length - 15}件をすべて表示`)}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              })() : (
                <div className="arena-dash-panel py-12 text-center text-sm text-muted-foreground">
                  {data.source === "profile-only"
                    ? (isEn ? "Could not load this player's battle log from the Brawl Stars API." : "ブロスタのAPIから、このプレイヤーのバトル履歴を取得できませんでした。")
                    : (isEn ? "No battle history available." : "バトル履歴がありません。")}
                </div>
              )}
            </section>
          )}

          {/* Roster Tab (Uniform Compact NEO-STARR Cards) */}
          {activeTab === "roster" && (
            <section aria-label={isEn ? "Owned Brawlers" : "所持キャラクター一覧"} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground tabular-nums">
                  {isEn
                    ? `${Array.isArray(data.brawlers) ? data.brawlers.length : 0} Brawlers owned · Select a card to view its guide & stats`
                    : `所持キャラ ${Array.isArray(data.brawlers) ? data.brawlers.length : 0}体 · カードを押すと詳細ページへ移動します`}
                </p>
                <div className="flex items-center gap-2">
                  <span id="player-brawler-sort-label" className="text-xs font-semibold text-muted-foreground">
                    {isEn ? "Sort by" : "並び替え"}
                  </span>
                  <Select
                    items={Object.entries(brawlerSortOptions).map(([value, label]) => ({ value, label }))}
                    value={brawlerSort}
                    onValueChange={(value) => { if (value && Object.hasOwn(brawlerSortOptions, value)) setBrawlerSort(value as PlayerBrawlerSort) }}
                  >
                    <SelectTrigger aria-labelledby="player-brawler-sort-label" className="w-[210px] border-white/15 bg-[rgba(9,14,29,0.85)] text-xs font-bold data-[size=default]:h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(brawlerSortOptions).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {sortPlayerBrawlers(Array.isArray(data.brawlers) ? data.brawlers : [], brawlerSort, locale).map((brawler) => {
                  const maxPower = 11
                  const power = brawler.power || 1
                  const powerRatio = (power / maxPower) * 100
                  const gadgets = Array.isArray(brawler.gadgets) ? brawler.gadgets : []
                  const starPowers = Array.isArray(brawler.starPowers) ? brawler.starPowers : []
                  const gears = Array.isArray(brawler.gears) ? brawler.gears : []
                  const hyperCharges = Array.isArray(brawler.hyperCharges) ? brawler.hyperCharges : []
                  const brawlerInfo = getBrawlerInfo(brawler.name, locale)

                  return (
                    // Detail pages run in Pages Functions, outside Next's static RSC router.
                    // eslint-disable-next-line @next/next/no-html-link-for-pages
                    <a
                      key={brawler.id}
                      href={localizePath(brawlerPath(brawler.name), locale)}
                      aria-label={isEn ? `View ${brawlerInfo.name} details` : `${brawlerInfo.name}の詳細を見る`}
                      className="block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                    >
                      <div className="arena-roster-card tabular-nums">
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            <div className="relative w-12 h-12 rounded-xl border border-white/20 bg-[#090e1d]/70 overflow-hidden flex items-center justify-center">
                              <User aria-hidden="true" className="w-6 h-6 text-primary/40" />
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`https://cdn.brawlify.com/brawlers/borders/${brawler.id}.png`}
                                alt={brawlerInfo.name}
                                className="w-full h-full object-cover absolute inset-0 z-10"
                                onError={(e) => { e.currentTarget.style.display = "none"; e.currentTarget.onerror = null }}
                              />
                            </div>
                            <span className="absolute -bottom-1 -right-1 z-20 bg-[#ffce00] text-[#0f1526] text-[10px] font-black px-1.5 py-0.5 rounded leading-none border border-[#090e1d]">
                              {power}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-extrabold text-base truncate text-white">{brawlerInfo.name}</h4>
                              {power === maxPower && (
                                <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 shrink-0">MAX</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-xs font-semibold text-muted-foreground">
                              <Trophy className="w-3.5 h-3.5 text-[#ffce00]" />
                              <span className="text-[#ffce00] font-extrabold">{brawler.trophies || 0}</span>
                              <span className="opacity-40">/</span>
                              <span>{brawler.highestTrophies || brawler.trophies || 0}</span>
                            </div>
                          </div>
                        </div>

                        {power < maxPower && (
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] text-muted-foreground">
                              <span>{isEn ? "Power" : "パワー"}</span>
                              <span>{power} / {maxPower}</span>
                            </div>
                            <Progress value={powerRatio} className="h-1.5" />
                          </div>
                        )}

                        <div className="arena-roster-equip">
                          <div className="arena-roster-eq-slot" title={`${isEn ? "Gadgets" : "ガジェット"}: ${gadgets.map(g => g.name).join(", ") || (isEn ? "None" : "なし")}`}>
                            <span className="text-[9px] font-bold text-emerald-400">G</span>
                            <div className="flex items-center gap-0.5">
                              {gadgets.length > 0 ? gadgets.slice(0, 2).map((g) => (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img key={g.id} src={`https://cdn.brawlify.com/gadgets/regular/${g.id}.png`} alt={g.name} className="w-5 h-5 rounded-full border border-emerald-500/40" onError={(e) => { e.currentTarget.style.display = "none" }} />
                              )) : <span className="text-[10px] text-muted-foreground">-</span>}
                            </div>
                          </div>
                          <div className="arena-roster-eq-slot" title={`${isEn ? "Star Powers" : "スターパワー"}: ${starPowers.map(s => s.name).join(", ") || (isEn ? "None" : "なし")}`}>
                            <span className="text-[9px] font-bold text-amber-400">SP</span>
                            <div className="flex items-center gap-0.5">
                              {starPowers.length > 0 ? starPowers.slice(0, 2).map((s) => (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img key={s.id} src={`https://cdn.brawlify.com/star-powers/regular/${s.id}.png`} alt={s.name} className="w-5 h-5 rounded-full border border-amber-500/40" onError={(e) => { e.currentTarget.style.display = "none" }} />
                              )) : <span className="text-[10px] text-muted-foreground">-</span>}
                            </div>
                          </div>
                          <div className="arena-roster-eq-slot" title={`${isEn ? "Gears" : "ギア"}: ${gears.map(g => g.name).join(", ") || (isEn ? "None" : "なし")}`}>
                            <span className="text-[9px] font-bold text-sky-400">{isEn ? "Gear" : "ギア"}</span>
                            <div className="flex items-center gap-0.5">
                              {gears.length > 0 ? (
                                <>
                                  {gears.slice(0, 2).map((g) => (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img key={g.id} src={`https://cdn.brawlify.com/gears/regular/${g.id}.png`} alt={g.name} className="w-5 h-5 rounded-full border border-sky-500/40" onError={(e) => { e.currentTarget.style.display = "none" }} />
                                  ))}
                                  {gears.length > 2 && <span className="text-[10px] font-extrabold text-sky-300">+{gears.length - 2}</span>}
                                </>
                              ) : <span className="text-[10px] text-muted-foreground">-</span>}
                            </div>
                          </div>
                          <div className="arena-roster-eq-slot" title={`${isEn ? "Hypercharge" : "ハイパーチャージ"}: ${hyperCharges.map(h => h.name).join(", ") || (isEn ? "None" : "なし")}`}>
                            <span className="text-[9px] font-bold text-purple-400">HC</span>
                            <div className="flex items-center gap-0.5">
                              {hyperCharges.length > 0 ? hyperCharges.slice(0, 1).map((h) => (
                                <Avatar key={h.id} className="w-5 h-5 rounded-full border border-purple-500/50">
                                  <AvatarImage src={`https://cdn.bsinfox.com/hypercharges/${h.id}.png`} alt={h.name} className="rounded-full object-contain" />
                                  <AvatarFallback role="img" aria-label={h.name} className="rounded-full bg-purple-600 text-white">
                                    <Zap className="w-3 h-3" aria-hidden="true" />
                                  </AvatarFallback>
                                </Avatar>
                              )) : <span className="text-[10px] text-muted-foreground">-</span>}
                            </div>
                          </div>
                        </div>
                      </div>
                    </a>
                  )
                })}
                {(!data.brawlers || data.brawlers.length === 0) && (
                  <div className="col-span-full arena-dash-panel py-12 text-center text-sm text-muted-foreground">
                    {isEn ? "No brawler data available." : "キャラクターデータがありません。"}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* プレイヤー名検索 複数候補選択モーダル */}
      <Sheet open={candidateModalOpen} onOpenChange={setCandidateModalOpen}>
        <SheetContent side="bottom" className="sm:max-w-lg mx-auto rounded-t-3xl max-h-[85dvh] p-0 flex flex-col border-white/15">
          <SheetHeader className="p-4 pr-12 sm:p-6 sm:pr-12 pb-3 border-b border-white/10 text-left">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              <SheetTitle className="text-lg font-bold text-white">
                {isEn
                  ? `Select Player (${candidates.length} matches)`
                  : `プレイヤーの選択（${candidates.length}件の候補）`}
              </SheetTitle>
            </div>
            <SheetDescription className="text-xs text-[#b6c5e2]">
              {isEn
                ? "Choose a player below to view their stats."
                : "該当するプレイヤーを選択して戦績を表示します。"}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4 pb-safe space-y-2 divide-y divide-white/10">
            {candidates.map((p: any) => {
              const pTag = p.player_tag || p.tag
              const rank = p.highest_ranked_rank > 0 ? getRankImage(p.highest_ranked_rank, locale) : null
              return (
                <button
                  key={pTag}
                  type="button"
                  onClick={() => {
                    setCandidateModalOpen(false)
                    handleSync(pTag)
                  }}
                  className="w-full pt-2 first:pt-0 p-3 flex items-center justify-between gap-2 sm:gap-3 rounded-2xl hover:bg-white/10 border border-transparent hover:border-white/15 transition-all text-left group"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <Avatar className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border border-white/15 shadow-md shrink-0">
                      <AvatarImage src={`https://cdn.brawlify.com/profile-icons/regular/${p.icon_id || 28000000}.png`} />
                      <AvatarFallback>{p.name?.[0]}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="font-bold text-base text-white group-hover:text-[#ffce00] transition-colors truncate">
                        {p.name}
                      </div>
                      <div className="text-xs text-[#94a3b8] font-mono tabular-nums">
                        #{pTag.replace(/^#/, "")}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    {rank && (
                      <div className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded-xl border border-white/15" title={`${isEn ? "Best Rank" : "最高ランク"}: ${rank.name} ${rank.tier}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={rank.url} alt={rank.name} className="w-6 h-6 object-contain" />
                        <span className="text-xs font-bold text-white">{rank.tier}</span>
                      </div>
                    )}
                    <div className="text-right tabular-nums">
                      <div className="font-extrabold text-sm text-[#ffce00]">
                        🏆 {p.trophies?.toLocaleString(numLocale)}
                      </div>
                      {p.highest_trophies > 0 && (
                        <div className="text-[11px] text-[#94a3b8]">
                          {isEn ? "Best " : "最高 "}{p.highest_trophies?.toLocaleString(numLocale)}
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
          <SearchTagHintFooter target="player" />
        </SheetContent>
      </Sheet>
    </div>
  )
}
