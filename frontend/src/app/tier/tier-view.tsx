"use client"

import { MODE_SLUGS, normalizeDate } from "@/lib/condition-pages"
import { useBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { useState, useEffect, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Trophy, Swords, Search, X, TrendingUp, TrendingDown, AlertTriangle, User, Users, ArrowRight, Clock3, MapPin, Layers } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getBrawlerInfo, BRAWLER_MAP } from "@/lib/brawlers"
import { normalizeBrawlerSearch } from "@/lib/brawler-directory"
import { translateMode, translateMap, getModeIconUrl } from "@/lib/translations"
import { API_URL } from "@/lib/config"
import type { TierListData } from "@/lib/tier-data"
import Link from "@/components/document-link"
import { brawlerPath } from "@/lib/brawler-paths"
import { BrawlerDirectoryLink } from "@/components/brawler-directory-link"
import { BrawlerPreviewLink } from "@/components/brawler-preview-link"
import DocumentLink from "@/components/document-link"
import { useLocale } from "@/lib/locale-context"
import { localizePath } from "@/lib/i18n"

import { characterDetailUrl, initialMatchup, type InitialMatchups } from "@/lib/matchup-preview"
import { fetchPublicStats, getCachedPublicStats } from "@/lib/public-stats-cache"
import { strongestByRarity, tierSummary, tierTopPickups } from "@/lib/page-insights"
import { tierFaq } from "@/lib/faq"
import { DataSummary } from "@/components/data-summary"
import { RankingTable } from "@/components/ranking-table"
import { FaqSection } from "@/components/faq-section"

const INITIAL_TIER_KEY = "global:all:all:"

interface CategoryData {
  modes: string[]
  maps: string[]
}

interface MatchupRow {
  brawler: string
  win_rate: number
  matches: number
}

interface CharacterDetail {
  character_id: string
  tier: string
  score?: number
  win_rate: number
  use_rate: number
  total_matches: number
  rank_position?: number
  kamo: MatchupRow[] | null
  tenteki: MatchupRow[] | null
  kamo_scope?: string
  tenteki_scope?: string
}

const RANK_TIERS = [
  { id: "all", label: "総合", labelEn: "All" },
  { id: "mythic", label: "エリート", labelEn: "Mythic" },
  { id: "legendary", label: "レジェンド", labelEn: "Legendary" },
  { id: "masters", label: "マスター・プロ", labelEn: "Masters & Pro" },
] as const

const tierConfig: Record<string, { label: string; labelEn: string }> = {
  "S+": { label: "最上位・優先候補", labelEn: "Top Meta / Priority Pick" },
  S: { label: "上位グループ", labelEn: "Strong Meta" },
  "A+": { label: "上位寄り", labelEn: "Upper Tier" },
  A: { label: "中央帯", labelEn: "Solid / Mid Tier" },
  B: { label: "下位寄り・実用", labelEn: "Viable / Situational" },
  C: { label: "状況を選ぶ", labelEn: "Niche Pick" },
  D: { label: "現環境では厳しい", labelEn: "Off-Meta" },
  "N/A": { label: "データ不足", labelEn: "Insufficient Data" },
}

const sheetTierGradient: Record<string, string> = {
  "S+": "from-purple-600 to-fuchsia-500",
  S: "from-pink-500 to-rose-500",
  "A+": "from-red-500 to-amber-500",
  A: "from-orange-500 to-yellow-500",
  B: "from-yellow-500 to-lime-500",
  C: "from-blue-500 to-cyan-500",
  D: "from-slate-500 to-gray-500",
  "N/A": "from-slate-500 to-stone-500",
}

export default function TierListPage({ initialTierData, initialMatchups, initialGachiTierData }: { initialTierData: TierListData; initialMatchups: InitialMatchups; initialGachiTierData?: TierListData | null }) {
  useBrawlerCatalog()
  const locale = useLocale()
  const isEn = locale === "en"
  const numberLocale = isEn ? "en-US" : "ja-JP"
  // Built from the server payload only, so server and client text match.
  const initialSummary = tierSummary(initialTierData, "global", undefined, undefined, locale)
  const initialGachiSummary = tierSummary(initialGachiTierData, "gachi", undefined, undefined, locale)
  const initialPickups = tierTopPickups(initialTierData, initialGachiTierData, initialMatchups, 5, locale)
  const initialRarityBest = strongestByRarity(initialTierData, locale)
  const initialFaq = tierFaq(initialSummary, initialTierData, initialGachiSummary, locale)
  const [tierData, setTierData] = useState<TierListData | null>(initialTierData)
  const [loading, setLoading] = useState(false)
  const [tierError, setTierError] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)
  const [selectedChar, setSelectedChar] = useState<CharacterDetail | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState(false)

  const [selectedType, setSelectedType] = useState("global")
  const [selectedRankTier, setSelectedRankTier] = useState("all") // all, mythic, legendary, masters
  const [subType, setSubType] = useState("all") // all, mode, map
  const [selectedId, setSelectedId] = useState("")
  const [charQuery, setCharQuery] = useState("")
  const [categories, setCategories] = useState<CategoryData>({ modes: [], maps: [] })
  const subTypeRef = useRef(subType)
  useEffect(() => {
    subTypeRef.current = subType
  }, [subType])

  // クライアントサイド・インメモリキャッシュ (0ms即時切り替え用)
  const dataCacheRef = useRef<Record<string, TierListData | CategoryData>>({
    [INITIAL_TIER_KEY]: initialTierData,
    ...(initialGachiTierData ? { "gachi:all:all:": initialGachiTierData } : {}),
  })
  const [detailRequest, setDetailRequest] = useState<{ url: string; hasPreview: boolean; nonce: number } | null>(null)

  const fetchWithDedup = async (cacheKey: string, url: string): Promise<TierListData | null> => {
    try {
      const data = (await fetchPublicStats(url)) as TierListData
      dataCacheRef.current[cacheKey] = data
      return data
    } catch (error) {
      console.error(error)
      return null
    }
  }

  useEffect(() => {
    if (selectedType !== "gachi") return
    let active = true
    const fetchCategories = async () => {
      try {
        const cacheKey = `categories:${selectedType}`
        const cachedCats = dataCacheRef.current[cacheKey] as CategoryData | undefined
        if (cachedCats) {
          setCategories(cachedCats)
        }
        const data = (await fetchPublicStats(`${API_URL}/meta/categories?type=${selectedType}`)) as CategoryData
        if (active && Array.isArray(data?.modes) && Array.isArray(data?.maps)) {
          dataCacheRef.current[cacheKey] = data
          setCategories(data)

          const currentSubType = subTypeRef.current
          setSelectedId((prevSelectedId) => {
            if (currentSubType === "mode" && !data.modes.includes(prevSelectedId)) {
              return data.modes.length > 0 ? data.modes[0] : ""
            }
            if (currentSubType === "map" && !data.maps.includes(prevSelectedId)) {
              return data.maps.length > 0 ? data.maps[0] : ""
            }
            return prevSelectedId
          })
        }
      } catch (err) {
        console.error(err)
      }
    }
    fetchCategories()
    return () => { active = false }
  }, [selectedType])

  // 選択に応じたTierデータの取得 (キャッシュ最優先・0ms即時切り替え)
  useEffect(() => {
    let active = true
    const cacheKey = selectedType === "global" ? INITIAL_TIER_KEY : `${selectedType}:${selectedRankTier}:${subType}:${selectedId}`
    const cachedData = dataCacheRef.current[cacheKey] as TierListData | undefined

    if (cachedData) {
      setTierData(cachedData)
      setTierError(false)
      setLoading(false)
    } else {
      setTierError(false)
      setLoading(true)
    }

    const fetchTierList = async () => {
      try {
        let url = `${API_URL}/meta/tier-list?type=${selectedType}`
        if (selectedType === "gachi") {
          url += `&rank_tier=${selectedRankTier}`
          if (subType !== "all" && selectedId) {
            url += `&sub_type=${subType}&id=${encodeURIComponent(selectedId)}`
          }
        }

        if (selectedType === "gachi" && subType !== "all" && !selectedId) {
          setLoading(false)
          return
        }

        const data = await fetchWithDedup(cacheKey, url)
        if (!active) return
        if (data) {
          setTierData(data)
          setTierError(false)
        } else if (!cachedData) {
          setTierData(null)
          setTierError(true)
        }
      } catch (err) {
        console.error(err)
        if (active && !cachedData) {
          setTierData(null)
          setTierError(true)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchTierList()
    return () => { active = false }
  }, [selectedType, selectedRankTier, subType, selectedId, retryNonce])

  useEffect(() => {
    if (!detailRequest) return
    let active = true
    const loadDetail = async () => {
      try {
        const data = (await fetchPublicStats(detailRequest.url)) as CharacterDetail
        if (active) setSelectedChar(data)
      } catch (err) {
        console.error(err)
        if (active) setModalError(!detailRequest.hasPreview)
      } finally {
        if (active) setModalLoading(false)
      }
    }
    void loadDetail()
    return () => { active = false }
  }, [detailRequest])

  const handleTypeChange = (value: string) => {
    setSelectedType(value)
  }

  const handleSubTypeChange = (value: string) => {
    setSubType(value)
    if (value === "mode" && categories.modes.length > 0) setSelectedId(categories.modes[0])
    else if (value === "map" && categories.maps.length > 0) setSelectedId(categories.maps[0])
    else setSelectedId("")
  }

  const fetchCharacterDetail = (charName: string) => {
    const url = characterDetailUrl(API_URL, charName, selectedType, selectedRankTier, subType, selectedId)
    const preview = getCachedPublicStats(url) || initialMatchup(initialMatchups, charName, selectedType, selectedRankTier, subType, selectedId)

    const currentTierChar = tierData?.characters?.[charName] || {
      win_rate: 50.0,
      use_rate: 0.0,
      total_matches: 0
    }

    let currentTier = "Unknown"
    if (tierData?.tiers) {
      for (const [tName, charList] of Object.entries(tierData.tiers as Record<string, string[]>)) {
        if (charList.includes(charName)) {
          currentTier = tName
          break
        }
      }
    }

    setSelectedChar({
      ...currentTierChar,
      character_id: charName,
      tier: currentTier,
      win_rate: currentTierChar.win_rate,
      use_rate: currentTierChar.use_rate,
      total_matches: currentTierChar.total_matches,
      kamo: null,
      tenteki: null,
      ...preview
    })
    setSheetOpen(true)
    setModalLoading(!preview)
    setModalError(false)
    setDetailRequest((prev) => ({
      url,
      hasPreview: Boolean(preview),
      nonce: (prev?.nonce ?? 0) + 1
    }))
  }

  const prefetchCharacterDetail = (name: string) => {
    if (initialMatchup(initialMatchups, name, selectedType, selectedRankTier, subType, selectedId)) return
    void fetchPublicStats(characterDetailUrl(API_URL, name, selectedType, selectedRankTier, subType, selectedId)).catch(() => {})
  }

  const updatedStamp = normalizeDate(tierData?.updated_at ?? null)
  const updatedAt = updatedStamp ? new Date(updatedStamp) : null
  const updatedLabel = updatedAt && Number.isFinite(updatedAt.getTime())
    ? new Intl.DateTimeFormat(isEn ? "en-US" : "ja-JP", {
        timeZone: "Asia/Tokyo",
        year: "numeric",
        month: isEn ? "short" : "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }).format(updatedAt)
    : null

  const normalizedCharQuery = normalizeBrawlerSearch(charQuery)
  const matchesCharQuery = (charId: string) => {
    if (!normalizedCharQuery) return true
    const info = getBrawlerInfo(charId, locale)
    return [info.nameJa, info.nameEn, charId].some((candidate) =>
      normalizeBrawlerSearch(candidate).includes(normalizedCharQuery)
    )
  }

  const hasEmptyTierData = Boolean(
    tierData?.tiers && Object.values(tierData.tiers).every((arr) => arr.length === 0)
  )
  const filteredRows = ['S+', 'S', 'A+', 'A', 'B', 'C', 'D', 'N/A']
    .map((tierKey) => {
      let chars = tierData?.tiers?.[tierKey] || []
      if (tierKey === 'N/A' && tierData?.tiers) {
        const allDefined = Object.keys(BRAWLER_MAP)
        const present = new Set(['S+', 'S', 'A+', 'A', 'B', 'C', 'D'].flatMap(k => tierData.tiers[k] || []))
        chars = allDefined.filter(c => !present.has(c))
      }
      if (normalizedCharQuery) {
        chars = chars.filter(matchesCharQuery)
      }
      return { tierKey, chars }
    })
    .filter((row) => row.chars.length > 0)

  const visibleCount = filteredRows.reduce((sum, row) => sum + row.chars.length, 0)

  const rankLabel = isEn
    ? (selectedRankTier === "all"
      ? "Mythic+"
      : (RANK_TIERS.find((tier) => tier.id === selectedRankTier)?.labelEn || "Mythic+"))
    : (selectedRankTier === "all"
      ? "エリート以上"
      : (RANK_TIERS.find((tier) => tier.id === selectedRankTier)?.label || "エリート以上"))
  const contextPrefix = subType === "mode" && selectedId
    ? `${translateMode(selectedId, locale)}${isEn ? " · " : "・"}`
    : subType === "map" && selectedId
      ? `${translateMap(selectedId, locale)}${isEn ? " · " : "・"}`
      : ""
  const activeScopeLabel = selectedType === "global"
    ? (isEn ? "Global" : "全体")
    : (isEn ? `${contextPrefix}Ranked (${rankLabel})` : `${contextPrefix}ガチバトル（${rankLabel}）`)
  const activeSummary = selectedType === "global"
    ? (tierData === initialTierData ? initialSummary : tierSummary(tierData, "global", undefined, undefined, locale))
    : tierSummary(tierData, "gachi", undefined, activeScopeLabel, locale)
  const selectedInfo = selectedChar ? getBrawlerInfo(selectedChar.character_id, locale) : null

  const formatMatchupScope = (scope?: string) => {
    if (!isEn) return scope || "選択条件"
    if (!scope || scope === "選択条件") return "Selected filter"
    if (scope === "全体") return "Global"
    if (scope === "ガチバトル") return "Ranked"
    return scope
  }

  return (
    <div className="arena-workspace arena-tier space-y-3.5 sm:space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-7xl mx-auto">
      <header className="arena-tier-header">
        <div className="space-y-1 sm:space-y-1.5 min-w-0">
          <p className="arena-tier-eyebrow">COMPETITIVE TIER LIST</p>
          <h1 className="text-[1.5rem] sm:text-3xl leading-tight font-extrabold tracking-tight flex items-center gap-2 sm:gap-2.5">
            <Trophy aria-hidden="true" className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
            {isEn ? (
              <span>
                <span className="inline-block">Brawl Stars Meta</span>{" "}
                <span className="inline-block">Tier List & Rankings</span>
              </span>
            ) : (
              <span>
                <span className="inline-block">ブロスタ最強キャラ</span>
                <span className="inline-block">ランキング・ティア表</span>
              </span>
            )}
          </h1>
          {!loading && tierData && (
            <p className="text-muted-foreground text-xs flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 tabular-nums">
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Clock3 aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                {isEn ? "Updated: " : "最終更新："}{updatedLabel
                  ? <time dateTime={updatedAt!.toISOString()}>{updatedLabel}<span className="hidden sm:inline">{isEn ? " (JST)" : "（日本時間）"}</span></time>
                  : "—"}
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span aria-hidden="true" className="opacity-50">·</span>
                <span>
                  {isEn
                    ? `${(tierData?.metrics?.analyzed_matches ?? 0).toLocaleString(numberLocale)} matches analyzed`
                    : `${(tierData?.metrics?.analyzed_matches ?? 0).toLocaleString(numberLocale)}件集計`}
                </span>
              </span>
            </p>
          )}
        </div>

        <div className="arena-tier-seg-group arena-tier-primary-switch shrink-0" role="group" aria-label={isEn ? "Switch dataset scope" : "集計対象切替"}>
          <button
            type="button"
            className={`arena-tier-seg-btn ${selectedType === "global" ? "is-active" : ""}`}
            aria-pressed={selectedType === "global"}
            onClick={() => handleTypeChange("global")}
          >
            {isEn ? "Global Tier" : "全体Tier"}
          </button>
          <button
            type="button"
            className={`arena-tier-seg-btn ${selectedType === "gachi" ? "is-active" : ""}`}
            aria-pressed={selectedType === "gachi"}
            onClick={() => handleTypeChange("gachi")}
          >
            <Trophy aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>{isEn ? "Ranked Tier" : "ガチバトルTier"}</span>
          </button>
        </div>
      </header>

      <nav aria-label={isEn ? "Related rankings" : "関連ランキング"} className="arena-tier-quicknav">
        <DocumentLink href="/modes" className="arena-tier-quickcard is-mode">
          <span className="arena-tier-quickcard-icon" aria-hidden="true">
            <Swords className="w-4 h-4" />
          </span>
          <span className="arena-tier-quickcard-body">
            <span className="arena-tier-quickcard-title">{isEn ? "By Mode" : "モード別"}</span>
            <span className="arena-tier-quickcard-sub">{isEn ? "Best Brawlers for every mode" : "ルールごとの最強キャラ"}</span>
          </span>
          <ArrowRight aria-hidden="true" className="arena-tier-quickcard-arrow w-4 h-4" />
        </DocumentLink>
        <DocumentLink href="/maps" className="arena-tier-quickcard is-map">
          <span className="arena-tier-quickcard-icon" aria-hidden="true">
            <MapPin className="w-4 h-4" />
          </span>
          <span className="arena-tier-quickcard-body">
            <span className="arena-tier-quickcard-title">{isEn ? "By Map" : "マップ別"}</span>
            <span className="arena-tier-quickcard-sub">{isEn ? "Browse map layouts & meta" : "マップ画像から環境を確認"}</span>
          </span>
          <ArrowRight aria-hidden="true" className="arena-tier-quickcard-arrow w-4 h-4" />
        </DocumentLink>
        <BrawlerDirectoryLink className="arena-tier-quickcard is-brawlers">
          <span className="arena-tier-quickcard-icon" aria-hidden="true">
            <Users className="w-4 h-4" />
          </span>
          <span className="arena-tier-quickcard-body">
            <span className="arena-tier-quickcard-title">{isEn ? "All Brawlers" : "キャラ一覧"}</span>
            <span className="arena-tier-quickcard-sub">{isEn ? "Full stats, matchups & counters" : "全キャラの詳細・相性データ"}</span>
          </span>
          <ArrowRight aria-hidden="true" className="arena-tier-quickcard-arrow w-4 h-4" />
        </BrawlerDirectoryLink>
      </nav>

      <section className="arena-tier-filterbar" aria-label={isEn ? "Tier list filters" : "ティア表フィルター"}>
        {selectedType === "gachi" ? (
          <>
            <div className="arena-tier-filter-row">
              <div className="arena-tier-filter-group">
                <span className="arena-tier-filter-label">{isEn ? "Filter" : "絞り込み"}</span>
                <div className="arena-tier-seg-group arena-tier-scope-switch" role="group" aria-label={isEn ? "Filter type" : "条件種別"}>
                  <button
                    type="button"
                    className={`arena-tier-seg-btn ${subType === "all" ? "is-active" : ""}`}
                    aria-pressed={subType === "all"}
                    onClick={() => handleSubTypeChange("all")}
                  >
                    <Layers aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? "All" : "すべて"}</span>
                  </button>
                  <button
                    type="button"
                    className={`arena-tier-seg-btn ${subType === "mode" ? "is-active" : ""}`}
                    aria-pressed={subType === "mode"}
                    onClick={() => handleSubTypeChange("mode")}
                  >
                    <Swords aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? "By Mode" : "モード別"}</span>
                  </button>
                  <button
                    type="button"
                    className={`arena-tier-seg-btn ${subType === "map" ? "is-active" : ""}`}
                    aria-pressed={subType === "map"}
                    onClick={() => handleSubTypeChange("map")}
                  >
                    <MapPin aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? "By Map" : "マップ別"}</span>
                  </button>
                </div>
              </div>

              {subType === "mode" && (
                <div className="arena-tier-mode-pills" role="group" aria-label={isEn ? "Select mode" : "モード選択"}>
                  {categories.modes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`arena-tier-seg-btn arena-tier-mode-pill ${selectedId === m ? "is-active" : ""}`}
                      aria-pressed={selectedId === m}
                      onClick={() => setSelectedId(m)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={getModeIconUrl(m)} alt="" width={16} height={16} className="w-4 h-4 object-contain shrink-0" />
                      <span>{translateMode(m, locale)}</span>
                    </button>
                  ))}
                </div>
              )}

              {subType === "map" && (
                <Select value={selectedId} onValueChange={(val) => setSelectedId(val || "")}>
                  <SelectTrigger className="w-full sm:w-[260px]">
                    <SelectValue placeholder={isEn ? "Select a map..." : "マップを選択..."}>
                      {selectedId ? translateMap(selectedId, locale) : (isEn ? "Select a map..." : "マップを選択...")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {categories.maps.map((m) => (
                      <SelectItem key={m} value={m}>{translateMap(m, locale)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="arena-tier-filter-row arena-tier-filter-row-sub">
              <div className="arena-tier-filter-group">
                <span className="arena-tier-filter-label">{isEn ? "Rank" : "ランク帯"}</span>
                <div className="arena-tier-seg-group arena-tier-rank-switch" role="group" aria-label={isEn ? "Rank tier filter" : "ランク帯フィルター"}>
                  {RANK_TIERS.map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      className={`arena-tier-seg-btn ${selectedRankTier === tier.id ? "is-active" : ""}`}
                      aria-pressed={selectedRankTier === tier.id}
                      onClick={() => setSelectedRankTier(tier.id)}
                    >
                      {isEn ? tier.labelEn : tier.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="arena-tier-search-wrap relative">
                <label htmlFor="tier-char-search" className="sr-only">{isEn ? "Filter by Brawler name" : "キャラ名で絞り込み"}</label>
                <Search aria-hidden="true" className="absolute left-3.5 top-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
                <input
                  id="tier-char-search"
                  type="search"
                  value={charQuery}
                  onChange={(e) => setCharQuery(e.target.value)}
                  placeholder={isEn ? "Search Brawlers..." : "キャラ名で絞り込み..."}
                  autoComplete="off"
                  className="h-11 w-full rounded-xl border text-base sm:text-sm pl-10 pr-11 outline-none transition-colors [&::-webkit-search-cancel-button]:appearance-none"
                />
                {charQuery && (
                  <button
                    type="button"
                    aria-label={isEn ? "Clear search" : "検索をクリア"}
                    onClick={() => setCharQuery("")}
                    className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground"
                  >
                    <X aria-hidden="true" className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="arena-tier-filter-row">
            <p className="text-xs sm:text-sm font-bold text-slate-300 tabular-nums">
              {isEn ? `Showing ${visibleCount} Brawlers` : `表示中 ${visibleCount}体`}
            </p>
            <div className="arena-tier-search-wrap relative">
              <label htmlFor="tier-char-search" className="sr-only">{isEn ? "Filter by Brawler name" : "キャラ名で絞り込み"}</label>
              <Search aria-hidden="true" className="absolute left-3.5 top-3.5 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                id="tier-char-search"
                type="search"
                value={charQuery}
                onChange={(e) => setCharQuery(e.target.value)}
                placeholder={isEn ? "Search Brawlers..." : "キャラ名で絞り込み..."}
                autoComplete="off"
                className="h-11 w-full rounded-xl border text-base sm:text-sm pl-10 pr-11 outline-none transition-colors [&::-webkit-search-cancel-button]:appearance-none"
              />
              {charQuery && (
                <button
                  type="button"
                  aria-label={isEn ? "Clear search" : "検索をクリア"}
                  onClick={() => setCharQuery("")}
                  className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground"
                >
                  <X aria-hidden="true" className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      <section id="tier-board" aria-labelledby="tier-board-title" className="space-y-4">
        <h2 id="tier-board-title" className="sr-only">
          {isEn ? "Brawl Stars Best Brawlers Tier List (Current Meta)" : "ブロスタ最強キャラ ティア表（最新環境）"}
        </h2>
        {loading ? (
          <div className="h-64 flex items-center justify-center border rounded-xl bg-card/50 backdrop-blur-sm">
            <span className="text-primary font-medium animate-pulse flex items-center gap-2">
              <Swords className="w-5 h-5 animate-spin" /> {isEn ? "Calculating tier data..." : "データ集計中..."}
            </span>
          </div>
        ) : (
          <div className="grid gap-4">
            {tierError && !tierData ? (
              <div role="alert" className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed border-destructive/40 rounded-xl bg-card/50 space-y-3">
                <AlertTriangle className="w-10 h-10 text-destructive/80" />
                <p className="text-sm font-medium text-foreground">
                  {isEn
                    ? "Failed to load tier list data. Please try again shortly."
                    : "ティア表のデータを取得できませんでした。時間をおいて再試行してください。"}
                </p>
                <button
                  type="button"
                  onClick={() => setRetryNonce(n => n + 1)}
                  className="inline-flex items-center justify-center rounded-lg border border-primary/40 bg-primary/15 px-4 py-2 text-sm font-bold text-primary hover:bg-primary/25 transition-colors"
                >
                  {isEn ? "Retry" : "再試行"}
                </button>
              </div>
            ) : hasEmptyTierData ? (
              <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed rounded-xl bg-card/50">
                <AlertTriangle className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
                <h3 className="text-xl font-bold text-foreground">{isEn ? "No data available yet" : "まだデータがありません"}</h3>
                <p className="text-muted-foreground mt-2 max-w-md">
                  {isEn ? (
                    <>
                      There isn&apos;t enough match data yet for the selected filter (Ranked tier, mode, or map).<br/>
                      Please check back as more player match logs are collected.
                    </>
                  ) : (
                    <>
                      指定された条件（ガチバトル・モード・マップ等）の分析データがまだ十分に集まっていません。<br/>
                      今後のプレイヤーデータの集計をお待ちください。
                    </>
                  )}
                </p>
              </div>
            ) : normalizedCharQuery && filteredRows.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 text-center border border-dashed rounded-xl bg-card/50 space-y-3">
                <p className="text-sm text-muted-foreground">
                  {isEn ? `No Brawlers matching "${charQuery}"` : `「${charQuery}」に一致するキャラが見つかりません`}
                </p>
                <button type="button" onClick={() => setCharQuery("")} className="text-sm font-bold text-primary hover:underline">
                  {isEn ? "Clear search" : "検索をクリア"}
                </button>
              </div>
            ) : (
              filteredRows.map(({ tierKey, chars }) => {
                const config = tierConfig[tierKey] || tierConfig['D']

                return (
                  <Card key={tierKey} data-arena-tier={tierKey} className="arena-tier-row overflow-hidden backdrop-blur-sm">
                    <div className="flex flex-col md:flex-row">
                      <div className="arena-tier-label md:w-28 flex md:flex-col items-center justify-between md:justify-center gap-1.5 p-3.5 md:p-4" title={isEn ? config.labelEn : config.label}>
                        <h3 className="text-3xl md:text-4xl font-black tracking-tight">{tierKey}</h3>
                        <span className="arena-tier-count tabular-nums">
                          {isEn ? `${chars.length} ${chars.length === 1 ? "Brawler" : "Brawlers"}` : `${chars.length}体`}
                        </span>
                      </div>

                      <div className="arena-tier-chips">
                        {chars.map((charId: string) => {
                          const info = getBrawlerInfo(charId, locale)
                          const stats = tierData?.characters?.[charId]
                          const hasStats = Boolean(stats && stats.total_matches > 0)

                          return (
                            <BrawlerPreviewLink
                              name={info.name}
                              href={hasStats ? brawlerPath(charId) : undefined}
                              key={charId}
                              onPreview={() => { fetchCharacterDetail(charId) }}
                              onIntent={() => prefetchCharacterDetail(charId)}
                              className="arena-tier-chip group"
                            >
                              <div className="arena-tier-chip-avatar relative overflow-hidden flex items-center justify-center shrink-0">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                {info.imageUrl && (
                                  <img
                                    loading="lazy"
                                    decoding="async"
                                    src={info.imageUrl}
                                    alt={info.name}
                                    className="object-cover w-full h-full relative z-10"
                                    onError={(e) => { e.currentTarget.style.display = "none"; e.currentTarget.onerror = null; }}
                                  />
                                )}
                                <User aria-hidden="true" className="w-6 h-6 text-primary/40 absolute" />
                              </div>
                              <span className="arena-tier-chip-name">{info.name}</span>
                            </BrawlerPreviewLink>
                          )
                        })}
                      </div>
                    </div>
                  </Card>
                )
              })
            )}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/brawlers" className="inline-flex items-center min-h-10 sm:min-h-0 text-sm font-medium text-primary hover:underline">
          {isEn ? "View all Brawlers" : "キャラ詳細一覧を見る"}
        </Link>
        <nav aria-label={isEn ? "On this page" : "ページ内目次"} className="flex flex-wrap items-center gap-1.5 text-xs">
          {initialPickups.length > 0 && <a href="#tier-top5-analysis" className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 font-bold text-zinc-300 hover:border-primary/40 hover:text-primary">{isEn ? "Top 5 Meta" : "最強TOP5"}</a>}
          <a href="#tier-top" className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 font-bold text-zinc-300 hover:border-primary/40 hover:text-primary">{isEn ? "Global Top 10" : "全体TOP10"}</a>
          {selectedType === "global" && initialGachiSummary && <a href="#tier-gachi-top" className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 font-bold text-zinc-300 hover:border-primary/40 hover:text-primary">{isEn ? "Ranked Top 5" : "ガチTOP5"}</a>}
          {initialRarityBest.length > 0 && <a href="#tier-by-rarity" className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 font-bold text-zinc-300 hover:border-primary/40 hover:text-primary">{isEn ? "Best by Rarity" : "レア度別最強"}</a>}
          <a href="#tier-modes" className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 font-bold text-zinc-300 hover:border-primary/40 hover:text-primary">{isEn ? "By Mode" : "モード別"}</a>
          <a href="#faq-tier" className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 font-bold text-zinc-300 hover:border-primary/40 hover:text-primary">FAQ</a>
        </nav>
      </div>
      {!loading && (activeSummary || tierData) && (
        <section aria-labelledby="tier-summary-title" className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-2 min-w-0">
          <h2 id="tier-summary-title" className="font-bold text-base sm:text-lg text-zinc-100">
            {isEn ? "Current Meta Overview & Data Scope" : "現環境の最強キャラ傾向・集計対象"}
          </h2>
          <DataSummary summary={activeSummary} />
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isEn
              ? (selectedType === "gachi"
                ? `Calculated from Ranked (Mythic+) match logs over the last 60 days (${(tierData?.metrics?.analyzed_matches ?? 0).toLocaleString(numberLocale)} player records), weighted toward the most recent 30 days.`
                : `Calculated from top-player battle logs over the last 60 days (${(tierData?.metrics?.analyzed_matches ?? 0).toLocaleString(numberLocale)} player records), weighted toward the most recent 30 days.`)
              : (selectedType === "gachi"
                ? `直近60日のガチバトル・エリート以上の戦績（${(tierData?.metrics?.analyzed_matches ?? 0).toLocaleString(numberLocale)} 件のプレイヤー戦績）から算出。直近30日を重視したランキング。`
                : `上位プレイヤーの直近60日のバトルログ（${(tierData?.metrics?.analyzed_matches ?? 0).toLocaleString(numberLocale)} 件のプレイヤー戦績）から算出。直近30日を重視したランキング。`)
            }
          </p>
          <nav aria-label={isEn ? "Tier list guides" : "Tier表の読み方ガイド"} className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs font-bold text-primary">
            <DocumentLink href="/guides/how-to-read-tier-and-winrate" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">
              {isEn ? "How to Read Tier Lists, Win Rates & Confidence Intervals" : "Tier表・勝率・信頼区間の正しい読み方"}
            </DocumentLink>
            <DocumentLink href="/guides" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">
              {isEn ? "All Strategy Guides" : "攻略ガイド一覧"}
            </DocumentLink>
          </nav>
        </section>
      )}
      {initialPickups.length > 0 && (
        <section id="tier-top5-analysis" aria-labelledby="tier-top5-analysis-title" className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-4 min-w-0">
          <div className="space-y-1">
            <h2 id="tier-top5-analysis-title" className="font-bold text-lg text-zinc-100">
              {isEn
                ? `Top ${initialPickups.length} Best Brawlers Right Now (Strengths, Ranked & Counters)`
                : `現環境の最強キャラ TOP${initialPickups.length}（強み・ガチバトル評価・対策）`}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isEn
                ? "Daily auto-updated stats for the highest-scoring Global Tier Brawlers—including win rate, pick rate, favorable matchups, and top counters."
                : "全体Tierスコア上位キャラの実測データ（勝率・使用率・有利対面・対策カウンター）を毎日自動更新しています。"}
            </p>
          </div>
          <ol className="grid gap-3 md:grid-cols-2">
            {initialPickups.map((item) => (
              <li key={item.id} className="rounded-xl border border-zinc-800/80 bg-zinc-950/50 p-3.5 sm:p-4 space-y-2.5 min-w-0">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 border border-primary/35 text-xs font-black text-primary tabular-nums">
                    {isEn ? `#${item.rank}` : `${item.rank}位`}
                  </span>
                  {item.imageUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={item.imageUrl} alt="" width={44} height={44} loading="lazy" className="w-11 h-11 rounded-xl border border-primary/25 shrink-0 object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <DocumentLink href={`/brawlers/${item.slug}`} className="font-extrabold text-base text-zinc-100 hover:text-primary hover:underline truncate">
                        {item.name}
                      </DocumentLink>
                      <Badge variant="outline" className="text-[11px] font-black border-primary/40 text-primary">
                        Tier {item.tier}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
                      {isEn ? (
                        <>
                          Global WR <strong className={item.winRate >= 50 ? "text-green-400" : "text-orange-400"}>{item.winRate.toFixed(1)}%</strong> · Pick Rate {item.useRate.toFixed(2)}% · {item.matches.toLocaleString(numberLocale)} matches
                        </>
                      ) : (
                        <>
                          全体勝率 <strong className={item.winRate >= 50 ? "text-green-400" : "text-orange-400"}>{item.winRate.toFixed(1)}%</strong> · 使用率 {item.useRate.toFixed(2)}% · {item.matches.toLocaleString(numberLocale)}件
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
                  {item.gachiTier && item.gachiWinRate !== null && (
                    <p className="tabular-nums">
                      {isEn ? (
                        <>
                          <span className="font-bold text-zinc-300">Ranked: </span>Tier {item.gachiTier} ({item.gachiWinRate.toFixed(1)}% WR)
                        </>
                      ) : (
                        <>
                          <span className="font-bold text-zinc-300">ガチバトル評価：</span>Tier {item.gachiTier}（勝率{item.gachiWinRate.toFixed(1)}%）
                        </>
                      )}
                    </p>
                  )}
                  {item.favorable.length > 0 && (
                    <p>
                      <span className="font-bold text-emerald-400">{isEn ? "Strong vs: " : "有利な対面："}</span>
                      {item.favorable.map((pair, idx) => (
                        <span key={pair.slug}>
                          {idx > 0 && (isEn ? ", " : "、")}
                          <DocumentLink href={`/brawlers/${pair.slug}`} className="text-zinc-200 hover:text-primary hover:underline">{pair.name}</DocumentLink>
                          <span className="tabular-nums">{isEn ? ` (${pair.winRate.toFixed(1)}%)` : `（${pair.winRate.toFixed(1)}%）`}</span>
                        </span>
                      ))}
                    </p>
                  )}
                  {item.counters.length > 0 && (
                    <p>
                      <span className="font-bold text-rose-400">{isEn ? "Counters: " : "対策・苦手キャラ："}</span>
                      {item.counters.map((pair, idx) => (
                        <span key={pair.slug}>
                          {idx > 0 && (isEn ? ", " : "、")}
                          <DocumentLink href={`/brawlers/${pair.slug}`} className="text-zinc-200 hover:text-primary hover:underline">{pair.name}</DocumentLink>
                          <span className="tabular-nums">{isEn ? ` (${pair.winRate.toFixed(1)}%)` : `（${pair.winRate.toFixed(1)}%）`}</span>
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      <RankingTable
        id="tier-top"
        title={isEn ? `${activeScopeLabel} Top 10 Best Brawlers` : `${activeScopeLabel}最強キャラランキング TOP10`}
        rows={loading ? [] : activeSummary?.top || []}
      />
      {selectedType === "global" && initialGachiSummary && (
        <RankingTable
          id="tier-gachi-top"
          title={isEn ? "Ranked (Mythic+) Top 5 Brawlers" : "ガチバトル（エリート以上）Tier 上位5キャラ"}
          rows={initialGachiSummary.top.slice(0, 5)}
        />
      )}
      {initialRarityBest.length > 0 && (
        <section id="tier-by-rarity" aria-labelledby="tier-by-rarity-title" className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-3 min-w-0">
          <div className="space-y-1">
            <h2 id="tier-by-rarity-title" className="font-bold text-lg text-zinc-100">
              {isEn ? "Best Brawler by Rarity" : "レア度別の最強キャラ"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isEn
                ? "The highest-ranked Brawler in each rarity by Global Tier Score—handy for deciding who to unlock or upgrade next."
                : "手持ちや育成優先度の参考に、各レア度で全体Tierスコアが最も高いキャラを抽出しています。"}
            </p>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {initialRarityBest.map(({ rarityId, rarityLabel, brawler }) => (
              <li key={rarityId}>
                <DocumentLink href={`/brawlers/${brawler.slug}`} className="group flex items-center gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-3 hover:border-primary/50 hover:bg-primary/5 transition-colors">
                  {brawler.imageUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={brawler.imageUrl} alt="" width={40} height={40} loading="lazy" className="w-10 h-10 rounded-lg border border-zinc-700/60 shrink-0 object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="block text-[11px] font-bold text-muted-foreground">{rarityLabel}</span>
                    <span className="block text-sm font-extrabold text-zinc-100 group-hover:text-primary truncate">{brawler.name}</span>
                    <span className="block text-xs text-muted-foreground tabular-nums">
                      {isEn
                        ? `Tier ${brawler.tier} · ${brawler.winRate.toFixed(1)}% WR (#${brawler.rank} Global)`
                        : `Tier ${brawler.tier} · 勝率${brawler.winRate.toFixed(1)}%（全体${brawler.rank}位）`}
                    </span>
                  </div>
                  <ArrowRight aria-hidden="true" className="w-4 h-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                </DocumentLink>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section id="tier-modes" aria-labelledby="tier-modes-title" className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="tier-modes-title" className="font-bold text-lg">
            {isEn ? "Best Brawlers by Mode & Map" : "モード別・マップ別の最強キャラランキング"}
          </h2>
          <div className="flex items-center gap-3 text-xs font-bold">
            <DocumentLink href="/maps" className="text-cyan-300 hover:underline">{isEn ? "View all maps" : "マップ一覧を見る"}</DocumentLink>
            <DocumentLink href="/companion" className="text-emerald-300 hover:underline">{isEn ? "Draft Companion" : "BAN・ピックツール"}</DocumentLink>
          </div>
        </div>
        <nav aria-label={isEn ? "Best Brawlers by mode" : "モード別最強キャラランキング"} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {Object.entries(MODE_SLUGS).map(([modeId, slug]) => (
            <DocumentLink key={modeId} href={`/modes/${slug}`} className="flex items-center gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/40 px-3 py-2.5 text-xs sm:text-sm font-bold text-zinc-200 hover:border-primary/50 hover:text-primary transition-colors">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={getModeIconUrl(modeId)} alt="" width={18} height={18} className="w-4 h-4 sm:w-[18px] sm:h-[18px] object-contain shrink-0" />
              <span className="truncate">{translateMode(modeId, locale)}</span>
            </DocumentLink>
          ))}
        </nav>
      </section>
      <FaqSection id="faq-tier" title={isEn ? "Brawl Stars Tier List FAQ" : "ブロスタ最強キャラに関するよくある質問"} items={initialFaq} />

      {/* キャラクター詳細モーダル (Sheet) */}
      {selectedChar && <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto backdrop-blur-xl border-l-primary/20">
          {selectedChar && (
            <div className="space-y-5 sm:space-y-6 px-4 sm:px-6 pb-8 pb-safe">
              <SheetHeader className="p-0 pt-5 pr-10 text-left">
                <div className="flex items-center gap-3.5 sm:gap-4 mb-2">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 border-2 shadow-xl ring-2 ring-primary/20 rounded-xl bg-primary/10 relative overflow-hidden flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {selectedInfo?.imageUrl && (
                      <img
                        src={selectedInfo.imageUrl}
                        alt={isEn ? (selectedInfo.name || selectedChar.character_id) : selectedChar.character_id}
                        className="object-cover w-full h-full rounded-lg absolute inset-0 z-10"
                        onError={(e) => { e.currentTarget.style.display = "none"; e.currentTarget.onerror = null; }}
                      />
                    )}
                    <User aria-hidden="true" className="w-8 h-8 text-primary/40" />
                  </div>
                  <div className="min-w-0">
                    <SheetTitle className="text-2xl sm:text-3xl font-black capitalize">{getBrawlerInfo(selectedChar.character_id, locale).name}</SheetTitle>
                    <SheetDescription className="flex flex-wrap items-center gap-2 mt-1">
                      <Badge variant="outline" className={`font-black text-sm bg-gradient-to-r ${sheetTierGradient[selectedChar.tier] || 'from-gray-500 to-gray-600'} text-white border-none`}>
                        {isEn ? `Meta Tier ${selectedChar.tier}` : `環境Tier ${selectedChar.tier}`}
                      </Badge>
                      <span className="text-xs font-mono tabular-nums text-muted-foreground">
                        {isEn
                          ? `Score: ${selectedChar.score} / ${selectedChar.total_matches.toLocaleString(numberLocale)} matches`
                          : `スコア: ${selectedChar.score} / ${selectedChar.total_matches}試合`}
                      </span>
                    </SheetDescription>
                    {selectedChar.total_matches > 0 && <a href={localizePath(brawlerPath(selectedChar.character_id), locale)} className="inline-flex items-center min-h-9 py-1 mt-1 text-xs text-primary hover:underline" onClick={event => {
                      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                      // Activity retains this page. Unmount the portal before its effects stop.
                      setDetailRequest(null)
                      setSheetOpen(false)
                      setSelectedChar(null)
                    }}>{isEn ? "View full Brawler profile" : "詳細ページを見る"}</a>}
                  </div>
                </div>
              </SheetHeader>

              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                <Card className="bg-secondary/20 border-none shadow-inner">
                  <div className="p-2.5 sm:p-4 flex flex-col items-center justify-center">
                    <span className="text-xs font-bold text-muted-foreground mb-1">{isEn ? "Win Rate" : "総合勝率"}</span>
                    <span className={`text-lg sm:text-2xl font-black tabular-nums ${selectedChar.win_rate >= 55 ? 'text-green-500' : selectedChar.win_rate >= 50 ? 'text-blue-500' : 'text-orange-500'}`}>
                      {selectedChar.win_rate}%
                    </span>
                  </div>
                </Card>
                <Card className="bg-secondary/20 border-none shadow-inner">
                  <div className="p-2.5 sm:p-4 flex flex-col items-center justify-center">
                    <span className="text-xs font-bold text-muted-foreground mb-1">{isEn ? "Pick Rate" : "観測内使用率"}</span>
                    <span className="text-lg sm:text-2xl font-black tabular-nums text-primary">
                      {selectedChar.use_rate}%
                    </span>
                  </div>
                </Card>
                <Card className="bg-secondary/20 border-none shadow-inner">
                  <div className="p-2.5 sm:p-4 flex flex-col items-center justify-center">
                    <span className="text-[10px] font-bold text-muted-foreground mb-1 text-center leading-tight">
                      {isEn ? <>Analyzed<br/>Matches</> : <>選択条件での<br/>分析試合数</>}
                    </span>
                    <span className="text-base sm:text-xl font-black tabular-nums text-foreground">
                      {isEn ? selectedChar.total_matches.toLocaleString(numberLocale) : selectedChar.total_matches}
                    </span>
                  </div>
                </Card>
              </div>

              {selectedChar.rank_position && (
                <p className="text-sm tabular-nums text-muted-foreground mt-4">
                  {isEn
                    ? `Rank: #${selectedChar.rank_position} / ${String(tierData?.metrics?.eligible_characters ?? "")} qualified Brawlers`
                    : `スコア順位: ${selectedChar.rank_position}位 / 判定対象${String(tierData?.metrics?.eligible_characters ?? "")}体`}
                </p>
              )}
              <div className="space-y-6 mt-8">
                {/* 有利な対面 */}
                <div className="space-y-3 relative p-4 rounded-xl bg-green-500/5 border border-green-500/20">
                  <h3 className="font-extrabold text-sm flex items-center gap-2 text-green-600 dark:text-green-400">
                    <TrendingUp className="w-5 h-5" />{" "}
                    {isEn ? (
                      <>
                        Top 5 Best Matchups <span className="text-[10px] text-muted-foreground font-normal">({formatMatchupScope(selectedChar.kamo_scope)} · Adjusted WR)</span>
                      </>
                    ) : (
                      <>
                        有利な対面 TOP5 <span className="text-[10px] text-muted-foreground font-normal">（{selectedChar.kamo_scope || "選択条件"}・補正勝率）</span>
                      </>
                    )}
                  </h3>
                  {selectedChar.kamo && selectedChar.kamo.length > 0 ? (
                    <div className="space-y-2">
                      {selectedChar.kamo.map((k: MatchupRow, idx: number) => {
                        const info = getBrawlerInfo(k.brawler, locale)
                        return (
                          <div key={idx} className="flex items-center justify-between p-2 rounded-lg hover:bg-green-500/10 transition-colors">
                            <div className="flex items-center gap-3">
                              <Avatar className="w-8 h-8 border border-green-500/30">
                                <AvatarImage src={info.imageUrl} />
                                <AvatarFallback className="bg-green-500/10"><User className="w-4 h-4 text-green-500/70" /></AvatarFallback>
                              </Avatar>
                              <span className="font-bold text-sm">{info.name}</span>
                            </div>
                            <div className="text-right tabular-nums">
                              <span className="font-black text-green-500">{k.win_rate}%</span>
                              <div className="text-[10px] text-muted-foreground">
                                {isEn ? `${k.matches.toLocaleString(numberLocale)} matches` : `${k.matches}戦`}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : modalLoading ? (
                    <div className="space-y-2 py-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-10 bg-green-500/10 rounded-lg animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground p-2">
                      {isEn
                        ? (modalError ? "Failed to load matchup data. Please reopen to try again." : "No favorable matchups with 5+ matches.")
                        : (modalError ? "対面データの取得に失敗しました。もう一度開いてください。" : "5戦以上の有利傾向の対面がありません。")}
                    </p>
                  )}
                </div>

                {/* 不利な対面 */}
                <div className="space-y-3 relative p-4 rounded-xl bg-red-500/5 border border-red-500/20">
                  <h3 className="font-extrabold text-sm flex items-center gap-2 text-red-600 dark:text-red-400">
                    <TrendingDown className="w-5 h-5" />{" "}
                    {isEn ? (
                      <>
                        Top 5 Hardest Counters <span className="text-[10px] text-muted-foreground font-normal">({formatMatchupScope(selectedChar.tenteki_scope)} · Adjusted WR)</span>
                      </>
                    ) : (
                      <>
                        不利な対面 TOP5 <span className="text-[10px] text-muted-foreground font-normal">（{selectedChar.tenteki_scope || "選択条件"}・補正勝率）</span>
                      </>
                    )}
                  </h3>
                  {selectedChar.tenteki && selectedChar.tenteki.length > 0 ? (
                    <div className="space-y-2">
                      {selectedChar.tenteki.map((t: MatchupRow, idx: number) => {
                        const info = getBrawlerInfo(t.brawler, locale)
                        return (
                          <div key={idx} className="flex items-center justify-between p-2 rounded-lg hover:bg-red-500/10 transition-colors">
                            <div className="flex items-center gap-3">
                              <Avatar className="w-8 h-8 border border-red-500/30">
                                <AvatarImage src={info.imageUrl} />
                                <AvatarFallback className="bg-red-500/10"><User className="w-4 h-4 text-destructive/70" /></AvatarFallback>
                              </Avatar>
                              <span className="font-bold text-sm">{info.name}</span>
                            </div>
                            <div className="text-right tabular-nums">
                              <span className="font-black text-red-500">{t.win_rate}%</span>
                              <div className="text-[10px] text-muted-foreground">
                                {isEn ? `${t.matches.toLocaleString(numberLocale)} matches` : `${t.matches}戦`}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : modalLoading ? (
                    <div className="space-y-2 py-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-10 bg-red-500/10 rounded-lg animate-pulse" />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground p-2">
                      {isEn
                        ? (modalError ? "Failed to load matchup data. Please reopen to try again." : "No unfavorable matchups with 5+ matches.")
                        : (modalError ? "対面データの取得に失敗しました。もう一度開いてください。" : "5戦以上の不利傾向の対面がありません。")}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>}
    </div>
  )
}
