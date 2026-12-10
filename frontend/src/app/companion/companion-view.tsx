"use client"

import { fetchPublicStats, getCachedPublicStats } from "@/lib/public-stats-cache"
import { draftDataUrls, cachedDraftDetails, fetchDraftBase, fetchDraftDetails, prefetchDraftData } from "@/lib/draft-data"

import { useBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { useState, useEffect, useMemo, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { translateMode, translateMap, getModeIconUrl } from "@/lib/translations"
import { getBrawlerInfo, BRAWLER_MAP } from "@/lib/brawlers"
import { Swords, Ban, Check, RefreshCw, Trophy, Target, User, Search, X, Undo2 } from "lucide-react"
import { API_URL } from "@/lib/config"
import Link from "@/components/document-link"
import { conditionPath } from "@/lib/condition-pages"
import { FaqSection } from "@/components/faq-section"
import { getCompanionFaq } from "@/lib/faq"
import { isDraftCategories, type DraftCategories } from "@/lib/draft-categories"
import { formatSignedPercentagePoints, resolveTurnPicks } from "@/lib/companion-logic"
import { useLocale } from "@/lib/locale-context"

function toKatakana(str: string): string {
  return str.replace(/[\u3041-\u3096]/g, match =>
    String.fromCharCode(match.charCodeAt(0) + 0x60)
  );
}

function toHiragana(str: string): string {
  return str.replace(/[\u30A1-\u30F6]/g, match =>
    String.fromCharCode(match.charCodeAt(0) - 0x60)
  );
}

type Phase = "setup" | "ban" | "pick" | "done"
type Team = "blue" | "red"
type DraftSnapshot = {
  phase: Phase
  allyBans: string[]
  enemyBans: string[]
  bluePicks: string[]
  redPicks: string[]
}

// フェーズ進行と動的ウェイト定義
// 敵確定数 = enemyPicks.length
const WEIGHTS = [
  { W_map: 0.7, W_counter: 0.0, W_syn: 0.3 }, // 敵0体
  { W_map: 0.5, W_counter: 0.2, W_syn: 0.3 }, // 敵1体
  { W_map: 0.3, W_counter: 0.4, W_syn: 0.3 }, // 敵2体
  { W_map: 0.2, W_counter: 0.5, W_syn: 0.3 }, // 敵3体
]

export default function DraftCompanionPage({ initialCategories, initialQueryMode = "", initialQueryMap = "" }: { initialCategories: DraftCategories; initialQueryMode?: string; initialQueryMap?: string }) {
  const locale = useLocale()
  const isEn = locale === "en"
  const catalogRevision = useBrawlerCatalog()
  const [phase, setPhase] = useState<Phase>("setup")
  const [categories, setCategories] = useState(initialCategories)

  // Setup State
  const initialMode = initialCategories.modes[0] ?? ""
  const initialMap = (initialMode ? initialCategories.mode_to_maps?.[initialMode]?.[0] : "") ?? ""
  const [selectedMode, setSelectedMode] = useState(initialMode)
  const [selectedMap, setSelectedMap] = useState(initialMap)
  const [myTeam, setMyTeam] = useState<Team>("blue")
  const [firstPickTeam, setFirstPickTeam] = useState<Team>("blue")

  // Client-only deep-link preselection (?mode=...&map=...) so SSR HTML stays
  // query-free while map pages can open the draft tool pre-configured.
  const appliedQueryRef = useRef("")
  useEffect(() => {
    if (phase !== "setup") return
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null
    const qMode = initialQueryMode || params?.get("mode") || ""
    const qMap = initialQueryMap || params?.get("map") || ""
    const key = `${qMode}|${qMap}`
    if ((!qMode && !qMap) || appliedQueryRef.current === key) return
    const matchMap = (list: string[], target: string) => {
      const norm = (value: string) => value.replace(/^gachi_/, "").trim().toLowerCase()
      return list.find(item => norm(item) === norm(target))
    }
    if (qMode && categories.modes.includes(qMode)) {
      const maps = categories.mode_to_maps[qMode] ?? []
      const matchedMap = qMap ? matchMap(maps, qMap) : undefined
      appliedQueryRef.current = key
      setSelectedMode(qMode)
      if (matchedMap) setSelectedMap(matchedMap)
      else if (maps.length > 0) setSelectedMap(maps[0])
      return
    }
    if (qMap) {
      for (const mode of categories.modes) {
        const matchedMap = matchMap(categories.mode_to_maps[mode] ?? [], qMap)
        if (matchedMap) {
          appliedQueryRef.current = key
          setSelectedMode(mode)
          setSelectedMap(matchedMap)
          return
        }
      }
    }
  }, [phase, initialQueryMode, initialQueryMap, categories])

  // Draft State
  const [allyBans, setAllyBans] = useState<string[]>([])
  const [enemyBans, setEnemyBans] = useState<string[]>([])
  const [bluePicks, setBluePicks] = useState<string[]>([])
  const [redPicks, setRedPicks] = useState<string[]>([])
  const [draftHistory, setDraftHistory] = useState<DraftSnapshot[]>([])

  // Character Search State
  const [charSearchQuery, setCharSearchQuery] = useState("")

  // Data State
  const [metaData, setMetaData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [detailsReady, setDetailsReady] = useState(false)
  const [detailsError, setDetailsError] = useState("")
  const draftRequestRef = useRef(0)
  const activityStateRef = useRef({ phase, detailsReady, selectedMode, selectedMap })
  useEffect(() => {
    activityStateRef.current = { phase, detailsReady, selectedMode, selectedMap }
  }, [phase, detailsReady, selectedMode, selectedMap])

  useEffect(() => {
    // Activity pauses effects while another tab is visible. Resume a pending
    // details request, or release a setup request cancelled while hidden.
    const latest = activityStateRef.current
    if (latest.phase === "setup") setLoading(false)
    else if (!latest.detailsReady) void retryDraftDetails(latest.selectedMode, latest.selectedMap)
    return () => { ++draftRequestRef.current }
  }, [])

  // Server choices remain usable when background revalidation fails.
  useEffect(() => {
    let active = true
    void fetchPublicStats<unknown>(`${API_URL}/meta/categories?type=gachi`).then(data => {
      if (active && isDraftCategories(data)) setCategories(data)
    }).catch(() => { /* Keep the last normal choices instead of an error-only page. */ })
    return () => { active = false }
  }, [])

  // 選択されたモードに属するマップを計算
  const availableMaps = useMemo(() => {
    if (!selectedMode) return categories.maps
    return categories.mode_to_maps[selectedMode] ?? []
  }, [selectedMode, categories])

  // モードが変わった時に、選択中マップが含まれていなければ自動補正する
  useEffect(() => {
    if (phase !== "setup") return
    if (categories.modes.length > 0 && !categories.modes.includes(selectedMode)) setSelectedMode(categories.modes[0])
    if (availableMaps.length === 0) setSelectedMap("")
    else if (availableMaps.length > 0 && (!selectedMap || !availableMaps.includes(selectedMap))) {
      setSelectedMap(availableMaps[0])
    }
  }, [availableMaps, selectedMap, categories, selectedMode, phase])

  useEffect(() => {
    if (phase !== "setup" || !selectedMode || !selectedMap || !availableMaps.includes(selectedMap)) return
    const timer = setTimeout(() => prefetchDraftData(draftDataUrls(API_URL, selectedMode, selectedMap)), 150)
    return () => clearTimeout(timer)
  }, [phase, selectedMode, selectedMap, availableMaps])

  // 検索クエリに基づきキャラクターを高速フィルタリング (ひらがな・カタカナ・英語・ローマ字対応)
  const filteredBrawlers = useMemo(() => {
    const allChars = Object.keys(BRAWLER_MAP)
    const q = charSearchQuery.trim().toLowerCase()
    if (!q) return allChars

    const qKata = toKatakana(q)
    const qHira = toHiragana(q)

    return allChars.filter(charKey => {
      const info = getBrawlerInfo(charKey, locale)
      const nameEn = info.nameEn.toLowerCase()
      const nameJa = info.nameJa.toLowerCase()
      const nameJaKata = toKatakana(nameJa)
      const nameJaHira = toHiragana(nameJa)

      return (
        nameEn.includes(q) ||
        nameJa.includes(q) ||
        nameJaKata.includes(qKata) ||
        nameJaHira.includes(qHira) ||
        charKey.toLowerCase().includes(q)
      )
    })
  }, [charSearchQuery, catalogRevision, locale])

  const dataErrorMessage = (err: unknown) => err instanceof TypeError
    ? (isEn ? "Network error. Please try again in a moment." : "通信に失敗しました。時間をおいて再試行してください。")
    : err instanceof Error && (err.message.startsWith("Statistics API") || err.name === "TimeoutError")
      ? (isEn ? "Could not load stats right now. Please try again shortly." : "データを取得できませんでした。時間をおいて再試行してください。")
    : err instanceof Error ? err.message : (isEn ? "Could not load stats." : "データを取得できませんでした")

  // BAN needs map scores only. Load Pick's pair matrix in the background.
  const handleStartDraft = async () => {
    const requestId = ++draftRequestRef.current
    const urls = draftDataUrls(API_URL, selectedMode, selectedMap)
    setLoading(true)
    setError("")
    setDetailsError("")
    setDetailsReady(false)
    const ready = cachedDraftDetails(urls)
    // Attach both handlers immediately, including when the base request fails.
    const details = ready ? Promise.resolve({ data: ready, error: null })
      : fetchDraftDetails(urls, locale).then(data => ({ data, error: null }), error => ({ data: null, error }))
    try {
      const data = ready || getCachedPublicStats(urls.base) || await fetchDraftBase(urls)
      if (requestId !== draftRequestRef.current) return
      if (!Object.keys(data.characters ?? {}).length) {
        throw new Error(
          isEn
            ? "Not enough Ranked match data for this map yet. Please select another map."
            : "このマップのガチバトルデータが不足しています。別のマップを選択してください。"
        )
      }
      setMetaData(data)
      setDetailsReady(!!ready)
      setPhase("ban")
      void details.then(result => {
        if (requestId !== draftRequestRef.current) return
        if (result.error) setDetailsError(dataErrorMessage(result.error))
        else {
          setMetaData(result.data)
          setDetailsReady(true)
        }
      })
    } catch (err) {
      if (requestId === draftRequestRef.current) setError(dataErrorMessage(err))
    } finally {
      if (requestId === draftRequestRef.current) setLoading(false)
    }
  }

  const retryDraftDetails = async (mode = selectedMode, map = selectedMap) => {
    if (!mode || !map) return
    const requestId = ++draftRequestRef.current
    setDetailsError("")
    try {
      const data = await fetchDraftDetails(draftDataUrls(API_URL, mode, map), locale)
      if (requestId !== draftRequestRef.current) return
      setMetaData(data)
      setDetailsReady(true)
    } catch (err) {
      if (requestId === draftRequestRef.current) setDetailsError(dataErrorMessage(err))
    }
  }

  const handleReset = () => {
    ++draftRequestRef.current
    setLoading(false)
    setError("")
    setDetailsReady(false)
    setDetailsError("")
    setPhase("setup")
    setAllyBans([])
    setEnemyBans([])
    setBluePicks([])
    setRedPicks([])
    setDraftHistory([])
    setCharSearchQuery("")
    setMetaData(null)
  }

  const handleUndo = () => {
    if (draftHistory.length === 0) return
    const prev = draftHistory[draftHistory.length - 1]
    setDraftHistory(h => h.slice(0, -1))
    setPhase(prev.phase)
    setAllyBans(prev.allyBans)
    setEnemyBans(prev.enemyBans)
    setBluePicks(prev.bluePicks)
    setRedPicks(prev.redPicks)
  }

  // ドラフトロジック：現在どちらのターンか？
  // BANフェーズ: 先に味方が3枠、そのあとに敵が3枠（ブラインドBANをシミュレート）
  // Pickフェーズ: 全6枠。1-2-2-1方式。
  const totalPicks = bluePicks.length + redPicks.length

  let currentTurnTeam: Team = "blue"
  let turnType: "ban" | "pick" = "ban"

  if (phase === "ban") {
    turnType = "ban"
    if (allyBans.length < 3) {
      currentTurnTeam = myTeam
    } else {
      currentTurnTeam = myTeam === "blue" ? "red" : "blue"
    }
  } else if (phase === "pick") {
    turnType = "pick"
    const pickOrder = ["first", "second", "second", "first", "first", "second"]
    if (totalPicks < 6) {
      const order = pickOrder[totalPicks]
      currentTurnTeam = order === "first" ? firstPickTeam : (firstPickTeam === "blue" ? "red" : "blue")
    }
  }

  // キャラクターを選択したときの処理
  const handleSelectCharacter = (charName: string) => {
    if (phase === "pick" && !detailsReady) return
    if (phase !== "ban" && phase !== "pick") return
    if (!charName || isExcluded(charName)) return
    if (phase === "ban") {
      if (currentTurnTeam === myTeam && allyBans.length >= 3) return
      if (currentTurnTeam !== myTeam && enemyBans.length >= 3) return
    } else if (phase === "pick") {
      if (currentTurnTeam === "blue" && bluePicks.length >= 3) return
      if (currentTurnTeam === "red" && redPicks.length >= 3) return
    }

    const snapshot: DraftSnapshot = {
      phase,
      allyBans: [...allyBans],
      enemyBans: [...enemyBans],
      bluePicks: [...bluePicks],
      redPicks: [...redPicks],
    }

    if (phase === "ban") {
      setDraftHistory(h => [...h, snapshot])
      if (currentTurnTeam === myTeam) {
        const newBans = [...allyBans, charName]
        setAllyBans(newBans)
      } else {
        const newBans = [...enemyBans, charName]
        setEnemyBans(newBans)
        if (newBans.length >= 3) {
          setPhase("pick")
        }
      }
    } else if (phase === "pick") {
      setDraftHistory(h => [...h, snapshot])
      if (currentTurnTeam === "blue") {
        const newBlue = [...bluePicks, charName]
        setBluePicks(newBlue)
        if (newBlue.length >= 3 && redPicks.length >= 3) setPhase("done")
      } else {
        const newRed = [...redPicks, charName]
        setRedPicks(newRed)
        if (bluePicks.length >= 3 && newRed.length >= 3) setPhase("done")
      }
    }
  }

  // 除外判定
  const isExcluded = (charName: string) => {
    if (phase === "ban") {
      if (currentTurnTeam === myTeam) {
        return allyBans.includes(charName)
      } else {
        return enemyBans.includes(charName)
      }
    }
    // Pickフェーズでは、BANされたキャラとPickされたキャラすべてを除外
    return allyBans.includes(charName) || enemyBans.includes(charName) || bluePicks.includes(charName) || redPicks.includes(charName)
  }

  // 自分のチームのピック、敵のチームのピックを取得
  const allyPicks = myTeam === "blue" ? bluePicks : redPicks
  const enemyPicks = myTeam === "blue" ? redPicks : bluePicks

  // キャラクターのメタ統計を正規化キーで安全に取得
  const getCharStats = (charId: string) => {
    if (!metaData?.characters) return null
    const norm = charId.toLowerCase().replace(/[\s_\-&.]/g, "")
    if (metaData.characters[charId]) return metaData.characters[charId]
    for (const [k, v] of Object.entries<any>(metaData.characters)) {
      if (k.toLowerCase().replace(/[\s_\-&.]/g, "") === norm) return v
    }
    return null
  }

  // 2キャラ間の直接対面勝率を取得 (双方向解決)
  const getMatchupWinRate = (myChar: string, enemyChar: string): number => {
    const myStats = getCharStats(myChar)
    const enemyStats = getCharStats(enemyChar)
    const normMy = myChar.toLowerCase().replace(/[\s_\-&.]/g, "")
    const normEnemy = enemyChar.toLowerCase().replace(/[\s_\-&.]/g, "")

    if (myStats?.matchups && typeof myStats.matchups[normEnemy] === "number") {
      return myStats.matchups[normEnemy]
    }
    if (enemyStats?.matchups && typeof enemyStats.matchups[normMy] === "number") {
      return 100.0 - enemyStats.matchups[normMy]
    }
    if (myStats?.kamo) {
      const k = myStats.kamo.find((item: any) => item.brawler.toLowerCase().replace(/[\s_\-&.]/g, "") === normEnemy)
      if (k) return k.win_rate
    }
    if (myStats?.tenteki) {
      const t = myStats.tenteki.find((item: any) => item.brawler.toLowerCase().replace(/[\s_\-&.]/g, "") === normEnemy)
      if (t) return t.win_rate
    }
    return 50.0
  }

  // 2キャラ間の味方ペア共起シナジー（リフト値）を取得 (双方向解決)
  const getPairSynergyLift = (myChar: string, allyChar: string): number => {
    const myStats = getCharStats(myChar)
    const allyStats = getCharStats(allyChar)
    const normMy = myChar.toLowerCase().replace(/[\s_\-&.]/g, "")
    const normAlly = allyChar.toLowerCase().replace(/[\s_\-&.]/g, "")

    if (myStats?.synergies && myStats.synergies[normAlly]?.lift !== undefined) {
      return myStats.synergies[normAlly].lift
    }
    if (allyStats?.synergies && allyStats.synergies[normMy]?.lift !== undefined) {
      return allyStats.synergies[normMy].lift
    }
    return 0.0
  }

  // サジェスト計算ロジック (4軸統合エンジン: マップ・モード・対面・味方シナジー)
  const suggestions = useMemo(() => {
    if (!metaData || !metaData.characters) return []
    if (phase === "pick" && !detailsReady) return []

    const chars = metaData.characters
    const results = []

    if (phase === "ban") {
      // おすすめBAN: マップ適性 (score) が高く、まだ除外されていないキャラ
      for (const [name, stats] of Object.entries<any>(chars)) {
        if (isExcluded(name) || stats.sample_sufficient === false) continue
        const sMap = stats.score ?? 50.0
        results.push({ name, score: sMap, reason: isEn ? "High Map Tier" : "マップTier高", type: "ban" })
      }
      results.sort((a, b) => b.score - a.score)
      return results.slice(0, 10)
    }

    if (phase === "pick") {
      // 現在ピックを行うチーム (currentTurnTeam) の視点で味方・敵を解決する
      const { turnAllyPicks, turnEnemyPicks } = resolveTurnPicks(currentTurnTeam, bluePicks, redPicks)
      const allyCount = turnAllyPicks.length
      const enemyCount = turnEnemyPicks.length

      // 盤面に応じた動的4軸ウェイトの決定 (合計は常に1.0)
      let W_map = 0.55
      let W_mode = 0.45
      let W_counter = 0.00
      let W_syn = 0.00

      if (enemyCount === 0 && allyCount === 1) {
        W_map = 0.40; W_mode = 0.25; W_counter = 0.00; W_syn = 0.35
      } else if (enemyCount === 0 && allyCount === 2) {
        W_map = 0.35; W_mode = 0.20; W_counter = 0.00; W_syn = 0.45
      } else if (enemyCount === 1 && allyCount === 0) {
        W_map = 0.35; W_mode = 0.20; W_counter = 0.45; W_syn = 0.00
      } else if (enemyCount === 1 && allyCount >= 1) {
        W_map = 0.30; W_mode = 0.20; W_counter = 0.30; W_syn = 0.20
      } else if (enemyCount === 2 && allyCount === 0) {
        W_map = 0.25; W_mode = 0.15; W_counter = 0.60; W_syn = 0.00
      } else if (enemyCount === 2 && allyCount >= 1) {
        W_map = 0.20; W_mode = 0.15; W_counter = 0.40; W_syn = 0.25
      } else if (enemyCount === 3 && allyCount >= 1) {
        W_map = 0.15; W_mode = 0.10; W_counter = 0.45; W_syn = 0.30
      }

      for (const [name, stats] of Object.entries<any>(chars)) {
        if (isExcluded(name) || stats.sample_sufficient === false) continue

        // 1. S_map (マップ適性: 50点基準)
        const S_map = stats.score ?? 50.0

        // 2. S_mode (モード適性: 50点基準)
        const S_mode = stats.mode_score ?? stats.score ?? 50.0

        // 3. S_counter (対面カウンター相性: 50点基準)
        let S_counter = 50.0
        let bestCounterName = ""
        let bestCounterWr = 50.0

        if (enemyCount > 0) {
          let totalCounterDiff = 0
          for (const enemy of turnEnemyPicks) {
            const wr = getMatchupWinRate(name, enemy)
            const diff = wr - 50.0
            totalCounterDiff += diff
            if (wr > bestCounterWr) {
              bestCounterWr = wr
              bestCounterName = enemy
            }
          }
          S_counter = 50.0 + (totalCounterDiff / enemyCount) * 1.5
        }

        // 4. S_syn (味方ペア共起シナジー: 50点基準)
        let S_syn = 50.0
        let bestSynergyAlly = ""
        let bestSynergyLift = 0.0

        if (allyCount > 0) {
          let totalLift = 0
          for (const ally of turnAllyPicks) {
            const lift = getPairSynergyLift(name, ally)
            totalLift += lift
            if (lift > bestSynergyLift) {
              bestSynergyLift = lift
              bestSynergyAlly = ally
            }
          }
          S_syn = 50.0 + (totalLift / allyCount) * 1.5
        }

        // 4軸スコアの合成
        const finalScore = (W_map * S_map) + (W_mode * S_mode) + (W_counter * S_counter) + (W_syn * S_syn)

        // スマート推薦理由バッジの動的生成（説得力特化・多重タグ）
        const badges: Array<{ label: string; type: "counter" | "synergy" | "map" | "mode" | "general" }> = []

        // 1. カウンターバッジ (敵への有利性)
        if (bestCounterName) {
          const enemyInfo = getBrawlerInfo(bestCounterName, locale)
          if (bestCounterWr >= 64.0) {
            badges.push({
              label: isEn
                ? `🔥 Hard Counter to ${enemyInfo.name} (${bestCounterWr.toFixed(0)}%)`
                : `🔥 ${enemyInfo.nameJa}を完封 (${bestCounterWr.toFixed(0)}%)`,
              type: "counter",
            })
          } else if (bestCounterWr >= 56.0) {
            badges.push({
              label: isEn
                ? `⚔️ Counters ${enemyInfo.name} (${bestCounterWr.toFixed(0)}%)`
                : `⚔️ ${enemyInfo.nameJa}に有利 (${bestCounterWr.toFixed(0)}%)`,
              type: "counter",
            })
          }
        }

        // 2. シナジーバッジ (味方との相乗効果)
        if (bestSynergyAlly) {
          const allyInfo = getBrawlerInfo(bestSynergyAlly, locale)
          if (bestSynergyLift >= 5.0) {
            badges.push({
              label: isEn
                ? `⚡ Elite Synergy w/ ${allyInfo.name} (+${bestSynergyLift.toFixed(1)}%)`
                : `⚡ ${allyInfo.nameJa}と黄金連携 (+${bestSynergyLift.toFixed(1)}%)`,
              type: "synergy",
            })
          } else if (bestSynergyLift >= 2.5) {
            badges.push({
              label: isEn
                ? `🤝 Strong Synergy w/ ${allyInfo.name} (+${bestSynergyLift.toFixed(1)}%)`
                : `🤝 ${allyInfo.nameJa}と好相性 (+${bestSynergyLift.toFixed(1)}%)`,
              type: "synergy",
            })
          }
        }

        // 3. マップ & モード適性バッジ
        if (S_map >= 62.0) {
          badges.push({ label: isEn ? "👑 Map S+ Tier" : "👑 マップS+ Tier", type: "map" })
        } else if (S_map >= 58.0) {
          badges.push({ label: isEn ? "🗺️ Top Map Pick" : "🗺️ マップ高適性", type: "map" })
        }

        if (S_mode >= 60.0 && S_mode > S_map) {
          badges.push({
            label: isEn ? `🎯 ${translateMode(selectedMode, "en")} Specialist` : `🎯 ${translateMode(selectedMode)}特化`,
            type: "mode",
          })
        }

        // デフォルトフォールバック
        if (badges.length === 0) {
          badges.push({ label: isEn ? "Safe Pick" : "安定ピック", type: "general" })
        }

        results.push({
          name,
          score: finalScore,
          badges,
          type: "pick",
          baseScore: S_map,
          modeScore: S_mode,
          counterScore: S_counter,
          synScore: S_syn,
          bestCounterWr,
          bestSynergyLift
        })
      }

      results.sort((a, b) => b.score - a.score)
      return results.slice(0, 10)
    }

    return []
  }, [phase, allyBans, enemyBans, bluePicks, redPicks, metaData, currentTurnTeam, selectedMode, detailsReady, locale, isEn])

  // 4軸統合による高精度勝率予測計算 (詳細メトリクス付き)
  const predictionStats = useMemo(() => {
    const defaultStats = {
      winRate: 50,
      allyEnvAvg: 50.0,
      enemyEnvAvg: 50.0,
      matchupAdvantage: 0.0,
      allySynergyTotal: 0.0
    }
    if (phase !== "done" || !metaData || !metaData.characters) return defaultStats

    let allyEnvTotal = 0
    let enemyEnvTotal = 0

    allyPicks.forEach(c => {
      const stats = getCharStats(c)
      allyEnvTotal += (stats?.score ?? 50.0)
    })
    enemyPicks.forEach(c => {
      const stats = getCharStats(c)
      enemyEnvTotal += (stats?.score ?? 50.0)
    })

    const allyEnvAvg = allyEnvTotal / (allyPicks.length || 1)
    const enemyEnvAvg = enemyEnvTotal / (enemyPicks.length || 1)

    // 対面マトリクス (味方3 vs 敵3 = 9対面) の総合アドバンテージ
    let matchupAdvantage = 0
    allyPicks.forEach(a => {
      enemyPicks.forEach(e => {
        const wr = getMatchupWinRate(a, e)
        matchupAdvantage += (wr - 50.0)
      })
    })
    matchupAdvantage = matchupAdvantage / 9.0 // 1対面あたりの平均勝率乖離

    // 味方シナジー総和 vs 敵シナジー総和
    let allySynergyTotal = 0
    if (allyPicks.length >= 2) {
      allySynergyTotal += getPairSynergyLift(allyPicks[0], allyPicks[1])
      if (allyPicks.length >= 3) {
        allySynergyTotal += getPairSynergyLift(allyPicks[0], allyPicks[2])
        allySynergyTotal += getPairSynergyLift(allyPicks[1], allyPicks[2])
      }
    }

    let enemySynergyTotal = 0
    if (enemyPicks.length >= 2) {
      enemySynergyTotal += getPairSynergyLift(enemyPicks[0], enemyPicks[1])
      if (enemyPicks.length >= 3) {
        enemySynergyTotal += getPairSynergyLift(enemyPicks[0], enemyPicks[2])
        enemySynergyTotal += getPairSynergyLift(enemyPicks[1], enemyPicks[2])
      }
    }

    // 環境適性の差分 (40%) + 対面相性アドバンテージ (40%) + チームシナジー差分 (20%)
    const envDiff = allyEnvTotal - enemyEnvTotal
    const synDiff = allySynergyTotal - enemySynergyTotal
    const totalAdvantage = (envDiff * 0.40) + (matchupAdvantage * 1.5 * 0.40) + (synDiff * 1.2 * 0.20)

    // シグモイド関数で勝率に変換
    const p = 1 / (1 + Math.exp(-0.15 * totalAdvantage))
    const winRate = Math.min(Math.max(Math.round(p * 100), 5), 95)

    return {
      winRate,
      allyEnvAvg,
      enemyEnvAvg,
      matchupAdvantage,
      allySynergyTotal
    }
  }, [phase, allyPicks, enemyPicks, metaData])

  // ================= UI Components =================

  if (phase === "setup") {
    return (
      <div className="arena-workspace arena-draft arena-draft-setup max-w-3xl mx-auto space-y-3.5 sm:space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="text-center space-y-1.5 sm:space-y-2">
          <h1 className="text-[1.5rem] sm:text-4xl leading-tight font-extrabold tracking-tight">
            {isEn ? (
              <>
                <span className="inline-block">Brawl Stars</span>{" "}
                <span className="inline-block">Ranked</span>{" "}
                <span className="inline-block">Draft Companion</span>
                <span className="inline-block text-[0.76em] text-slate-300 font-bold"> (Ban &amp; Pick Tool)</span>
              </>
            ) : (
              <>
                <span className="inline-block">ブロスタ</span>{" "}
                <span className="inline-block">ガチバトル</span>{" "}
                <span className="inline-block">ピックツール</span>
                <span className="inline-block text-[0.76em] text-slate-300 font-bold">（BAN・ピック提案）</span>
              </>
            )}
          </h1>
        </div>

        <Card className="arena-setup-card">
          {error && (
            <CardHeader className="pb-0">
              <p role="alert" className="text-sm text-destructive">{error}</p>
            </CardHeader>
          )}
          <CardContent className="space-y-4 sm:space-y-6 p-3.5 sm:p-7">
            <div className="space-y-2.5">
              <span id="draft-mode-label" className="arena-setup-label">{isEn ? "Mode" : "モード"}</span>
              <div role="radiogroup" aria-labelledby="draft-mode-label" className="arena-mode-grid">
                {categories.modes.map((m: string) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={selectedMode === m}
                    data-mode={m}
                    disabled={loading}
                    onClick={() => setSelectedMode(m)}
                    className={`arena-mode-tile${selectedMode === m ? " is-active" : ""}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={getModeIconUrl(m)} alt="" className="w-6 h-6 object-contain shrink-0" />
                    <span>{translateMode(m, locale)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <span id="draft-map-label" className="arena-setup-label">{isEn ? "Map" : "マップ"}</span>
              <div role="radiogroup" aria-labelledby="draft-map-label" className="arena-map-grid">
                {availableMaps.map((m: string) => {
                  const isSelected = selectedMap === m
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={loading}
                      onClick={() => setSelectedMap(m)}
                      className={`arena-map-card${isSelected ? " is-active" : ""}`}
                    >
                      <span className="truncate">{translateMap(m, locale)}</span>
                      {isSelected && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <span id="draft-myteam-label" className="arena-setup-label">{isEn ? "Your Team" : "自チーム"}</span>
                <div role="radiogroup" aria-labelledby="draft-myteam-label" className="arena-team-grid">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={myTeam === "blue"}
                    disabled={loading}
                    onClick={() => setMyTeam("blue")}
                    className={`arena-team-btn is-blue${myTeam === "blue" ? " is-active" : ""}`}
                  >
                    {isEn ? "Blue Team" : "青チーム"}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={myTeam === "red"}
                    disabled={loading}
                    onClick={() => setMyTeam("red")}
                    className={`arena-team-btn is-red${myTeam === "red" ? " is-active" : ""}`}
                  >
                    {isEn ? "Red Team" : "赤チーム"}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <span id="draft-firstpick-label" className="arena-setup-label">{isEn ? "First Pick" : "先攻チーム"}</span>
                <div role="radiogroup" aria-labelledby="draft-firstpick-label" className="arena-team-grid">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={firstPickTeam === "blue"}
                    disabled={loading}
                    onClick={() => setFirstPickTeam("blue")}
                    className={`arena-team-btn is-blue${firstPickTeam === "blue" ? " is-active" : ""}`}
                  >
                    {isEn ? "Blue Team" : "青チーム"}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={firstPickTeam === "red"}
                    disabled={loading}
                    onClick={() => setFirstPickTeam("red")}
                    className={`arena-team-btn is-red${firstPickTeam === "red" ? " is-active" : ""}`}
                  >
                    {isEn ? "Red Team" : "赤チーム"}
                  </button>
                </div>
              </div>
            </div>

            <Button
              className="w-full min-h-[50px] text-base font-extrabold"
              size="lg"
              onClick={handleStartDraft}
              disabled={loading || !selectedMap}
            >
              {loading ? (isEn ? "Loading data..." : "データ読み込み中...") : (isEn ? "Start Draft" : "ドラフトを開始する")}
            </Button>
          </CardContent>
        </Card>
        <p className="text-xs sm:text-sm text-muted-foreground text-center leading-relaxed max-w-2xl mx-auto">
          {isEn
            ? "Pick the mode, map, and sides to launch a live draft. Get free Ban recommendations, Pick suggestions, and counter matchups powered by recent Ranked data."
            : "モード・マップ・チームを選んでドラフトを開始します。最新の対戦データからおすすめBAN・ピック候補・カウンター相性を無料で提案します。"}
        </p>
        <nav aria-label={isEn ? "Mode and map rankings" : "モード・マップのランキング"} className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <Link href="/modes" className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:text-primary">{isEn ? "All Modes" : "モード一覧"}</Link>
          <Link href="/maps" className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:text-primary">{isEn ? "All Maps" : "マップ一覧"}</Link>
          {conditionPath("modes", selectedMode) && (
            <Link href={conditionPath("modes", selectedMode)!} className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:text-primary">
              {isEn ? `${translateMode(selectedMode, "en")} Rankings` : `${translateMode(selectedMode)}のランキング`}
            </Link>
          )}
          {selectedMap && conditionPath("maps", selectedMap) && (
            <Link href={conditionPath("maps", selectedMap)!} className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:text-primary">
              {isEn ? `${translateMap(selectedMap, "en")} Rankings` : `${translateMap(selectedMap)}のランキング`}
            </Link>
          )}
        </nav>
        <section aria-labelledby="companion-how-title" className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-3">
          <h2 id="companion-how-title" className="font-bold text-lg">
            {isEn ? "How Ranked Pick Suggestions Work (4-Axis Score)" : "ガチバトル ピック提案の仕組み（4軸スコア）"}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {isEn
              ? "Using Mythic+ Ranked match data, the tool dynamically weights four factors as the draft unfolds to surface the best Brawler picks."
              : "エリート以上のガチバトル対戦データをもとに、盤面の進行に合わせて4つの指標を自動で重み付けしておすすめキャラを算出します。"}
          </p>
          <ul className="grid sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-muted-foreground">
            <li className="rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-3">
              <strong className="block text-zinc-200 mb-0.5">{isEn ? "1. Map Fit" : "1. マップ適性"}</strong>
              {isEn ? "Evaluates Tier score and win rate on the selected map" : "選択したマップでのTierスコア・勝率を評価"}
            </li>
            <li className="rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-3">
              <strong className="block text-zinc-200 mb-0.5">{isEn ? "2. Mode Fit" : "2. モード適性"}</strong>
              {isEn ? "Factors in overall consistency across the game mode" : "同じルールのモード全体での安定感を反映"}
            </li>
            <li className="rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-3">
              <strong className="block text-zinc-200 mb-0.5">{isEn ? "3. Counter Matchups" : "3. 対面カウンター相性"}</strong>
              {isEn ? "Scores head-to-head advantage against locked enemy picks" : "すでに確定した敵ピックに対する有利度を計算"}
            </li>
            <li className="rounded-xl border border-zinc-800/80 bg-zinc-950/40 p-3">
              <strong className="block text-zinc-200 mb-0.5">{isEn ? "4. Team Synergy" : "4. 味方シナジー"}</strong>
              {isEn ? "Adds win-rate lift when paired with your locked allies" : "味方ピックと組んだときの勝率上昇幅を加算"}
            </li>
          </ul>
          <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
            {isEn
              ? "Lead with versatile First Picks that have few hard counters, then use late picks and Last Pick to punish holes in the enemy comp for a much steadier Ranked win rate."
              : "先出しでは明確な弱点が少ない汎用キャラを軸にし、後出しやラストピックで相手編成の穴を突くカウンターを合わせるとドラフト全体の勝率が安定します。"}
          </p>
          <nav aria-label={isEn ? "Draft strategy guides" : "ドラフト攻略ガイド"} className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs sm:text-sm font-bold text-primary">
            <Link prefetch={false} href="/guides/ranked-ban-pick-basics" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">
              {isEn ? "Read Ranked Ban & Pick Basics" : "ガチバトルBAN・ピック基本戦略を読む"}
            </Link>
            <Link prefetch={false} href="/guides" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">
              {isEn ? "All Guides" : "攻略ガイド一覧"}
            </Link>
          </nav>
        </section>
        <FaqSection id="faq-companion" items={getCompanionFaq(locale)} />
      </div>
    )
  }

  return (
    <div className="arena-workspace arena-draft arena-draft-board max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-secondary/30 p-4 rounded-xl border border-primary/10">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            {phase === "ban" && <><Ban className="w-6 h-6 text-red-500" /> {isEn ? "Ban Phase" : "BANフェーズ"}</>}
            {phase === "pick" && <><Swords className="w-6 h-6 text-primary" /> {isEn ? "Pick Phase" : "Pickフェーズ"}</>}
            {phase === "done" && <><Check className="w-6 h-6 text-green-500" /> {isEn ? "Draft Complete" : "ドラフト完了"}</>}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1">
            {translateMode(selectedMode, locale)} - {translateMap(selectedMap, locale)}
            <Badge variant="outline" className={myTeam === "blue" ? "text-blue-500 border-blue-200" : "text-red-500 border-red-200"}>
              {isEn
                ? `Your Team: ${myTeam === "blue" ? "Blue" : "Red"}`
                : `自チーム: ${myTeam === "blue" ? "青チーム" : "赤チーム"}`}
            </Badge>
            <Badge variant="secondary">
              {isEn
                ? `First Pick: ${firstPickTeam === "blue" ? "Blue" : "Red"}`
                : `先攻: ${firstPickTeam === "blue" ? "青チーム" : "赤チーム"}`}
            </Badge>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {phase !== "done" && (
            <span className="text-sm font-bold">
              {isEn ? "Current: " : "現在: "}
              <span className={currentTurnTeam === "blue" ? "text-blue-500" : "text-red-500"}>
                {currentTurnTeam === "blue"
                  ? (isEn ? "Blue Team's Turn" : "青チームのターン")
                  : (isEn ? "Red Team's Turn" : "赤チームのターン")}
              </span>
            </span>
          )}
          <Button variant="outline" size="sm" onClick={handleUndo} disabled={draftHistory.length === 0} className="min-h-11 sm:min-h-9 px-3">
            <Undo2 className="w-4 h-4 mr-1.5" /> {isEn ? "Undo" : "1つ戻す"}
          </Button>
          <Button variant="outline" size="sm" onClick={handleReset} className="min-h-11 sm:min-h-9 px-3">
            <RefreshCw className="w-4 h-4 mr-1.5" /> {isEn ? "Reset" : "リセット"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">

        {/* Left/Top: Draft Board */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-6">
          <Card className="border-primary/20 shadow-md">
            <CardHeader className="pb-3 border-b bg-secondary/10">
              <CardTitle className="text-lg">{isEn ? "Draft Board" : "ドラフトボード"}</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-2 md:grid-cols-3 gap-2 sm:gap-6">

              {/* Blue Team Area */}
              <div className="space-y-3">
                <h3 className="font-bold text-blue-500 flex flex-col items-center justify-center bg-blue-500/10 p-1.5 sm:p-2 rounded-lg text-xs sm:text-base leading-tight">
                  <span>{isEn ? "Blue Team" : "青チーム"}</span>
                  <span className="font-normal text-[11px] sm:text-sm">
                    {firstPickTeam === "blue"
                      ? (isEn ? "(First Pick)" : "(先攻)")
                      : (isEn ? "(Second Pick)" : "(後攻)")}
                  </span>
                </h3>
                <div className="flex flex-col gap-3">
                  {[0, 1, 2].map(i => {
                    const charName = bluePicks[i]
                    const info = charName ? getBrawlerInfo(charName, locale) : null
                    const isActive = phase === "pick" && currentTurnTeam === "blue" && bluePicks.length === i
                    return (
                      <div key={`blue-${i}`} className={`arena-draft-pick-slot h-12 sm:h-16 rounded-lg border-2 flex items-center justify-start px-2 py-1.5 sm:p-2 gap-2 sm:gap-3 transition-all min-w-0 ${isActive ? 'is-active border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)] animate-pulse' : 'border-secondary bg-secondary/20'}`}>
                        {charName && info ? (
                          <>
                            <div className="w-8 h-8 sm:w-10 sm:h-10 border border-blue-500/50 rounded-md shrink-0 bg-primary/10 relative overflow-hidden flex items-center justify-center">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              {info.imageUrl ? (
                                <img src={info.imageUrl} alt={info.name} className="object-cover w-full h-full rounded-sm absolute inset-0 z-10" />
                              ) : (
                                <User className="w-4 h-4 text-primary/40" />
                              )}
                            </div>
                            <span className="font-bold text-xs sm:text-sm truncate min-w-0 flex-1">{info.name}</span>
                          </>
                        ) : (
                          <span className="text-muted-foreground text-xs sm:text-sm mx-auto tabular-nums">
                            {isEn ? `Pick ${i + 1}` : `選択 ${i + 1}`}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Red Team Area */}
              <div className="space-y-3">
                <h3 className="font-bold text-red-500 flex flex-col items-center justify-center bg-red-500/10 p-1.5 sm:p-2 rounded-lg text-xs sm:text-base leading-tight">
                  <span>{isEn ? "Red Team" : "赤チーム"}</span>
                  <span className="font-normal text-[11px] sm:text-sm">
                    {firstPickTeam === "red"
                      ? (isEn ? "(First Pick)" : "(先攻)")
                      : (isEn ? "(Second Pick)" : "(後攻)")}
                  </span>
                </h3>
                <div className="flex flex-col gap-3">
                  {[0, 1, 2].map(i => {
                    const charName = redPicks[i]
                    const info = charName ? getBrawlerInfo(charName, locale) : null
                    const isActive = phase === "pick" && currentTurnTeam === "red" && redPicks.length === i
                    return (
                      <div key={`red-${i}`} className={`arena-draft-pick-slot h-12 sm:h-16 rounded-lg border-2 flex items-center justify-start px-2 py-1.5 sm:p-2 gap-2 sm:gap-3 transition-all min-w-0 ${isActive ? 'is-active border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)] animate-pulse' : 'border-secondary bg-secondary/20'}`}>
                        {charName && info ? (
                          <>
                            <div className="w-8 h-8 sm:w-10 sm:h-10 border border-red-500/50 rounded-md shrink-0 bg-primary/10 relative overflow-hidden flex items-center justify-center">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              {info.imageUrl ? (
                                <img src={info.imageUrl} alt={info.name} className="object-cover w-full h-full rounded-sm absolute inset-0 z-10" />
                              ) : (
                                <User className="w-4 h-4 text-primary/40" />
                              )}
                            </div>
                            <span className="font-bold text-xs sm:text-sm truncate min-w-0 flex-1">{info.name}</span>
                          </>
                        ) : (
                          <span className="text-muted-foreground text-xs sm:text-sm mx-auto tabular-nums">
                            {isEn ? `Pick ${i + 1}` : `選択 ${i + 1}`}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Bans Area */}
              <div className="space-y-3 col-span-2 md:col-span-1">
                <h3 className="font-bold text-muted-foreground flex flex-col items-center justify-center bg-secondary/30 p-1.5 sm:p-2 rounded-lg text-xs sm:text-base leading-tight">
                  <span className="flex items-center gap-1"><Ban className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> {isEn ? "Bans" : "BAN指定"}</span>
                  <span className="hidden md:inline font-normal opacity-0 text-[11px] sm:text-sm">.</span>
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-1 gap-3 sm:gap-4">
                  {/* Ally Bans */}
                  <div className="space-y-2 min-w-0">
                    <div className="text-xs text-center font-bold text-muted-foreground">{isEn ? "Ally Bans" : "味方 BAN"}</div>
                    <div className="flex flex-col gap-2">
                      {[0, 1, 2].map(i => {
                        const charName = allyBans[i]
                        const info = charName ? getBrawlerInfo(charName, locale) : null
                        const isActive = phase === "ban" && currentTurnTeam === myTeam && allyBans.length === i
                        return (
                          <div key={`allyban-${i}`} className={`arena-draft-ban-slot h-11 sm:h-16 rounded-lg border-2 flex items-center justify-start px-2 py-1 sm:p-2 gap-2 sm:gap-3 relative overflow-hidden min-w-0 ${isActive ? 'is-active border-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.5)] animate-pulse' : 'border-secondary bg-secondary/20'}`}>
                            {charName && info ? (
                              <>
                                <div className="w-7 h-7 sm:w-10 sm:h-10 opacity-60 grayscale rounded-md shrink-0 bg-primary/10 relative overflow-hidden flex items-center justify-center">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  {info.imageUrl ? (
                                    <img src={info.imageUrl} alt={info.name} className="object-cover w-full h-full rounded-sm absolute inset-0 z-10" />
                                  ) : (
                                    <User className="w-4 h-4 text-primary/40" />
                                  )}
                                </div>
                                <div className="absolute inset-0 bg-red-500/15 flex items-center justify-center pointer-events-none">
                                  <div className="w-full h-0.5 bg-red-500/70 rotate-45 absolute" />
                                </div>
                                <span className="font-bold text-[11px] sm:text-sm truncate min-w-0 flex-1 z-10">{info.name}</span>
                              </>
                            ) : (
                              <span className="text-xs sm:text-sm text-muted-foreground mx-auto">{isEn ? "Ban" : "BAN"}</span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                  {/* Enemy Bans */}
                  <div className="space-y-2 min-w-0">
                    <div className="text-xs text-center font-bold text-muted-foreground">{isEn ? "Enemy Bans" : "相手 BAN"}</div>
                    <div className="flex flex-col gap-2">
                      {[0, 1, 2].map(i => {
                        const charName = enemyBans[i]
                        const info = charName ? getBrawlerInfo(charName, locale) : null
                        const isActive = phase === "ban" && currentTurnTeam !== myTeam && enemyBans.length === i
                        return (
                          <div key={`enemyban-${i}`} className={`arena-draft-ban-slot h-11 sm:h-16 rounded-lg border-2 flex items-center justify-start px-2 py-1 sm:p-2 gap-2 sm:gap-3 relative overflow-hidden min-w-0 ${isActive ? 'is-active border-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.5)] animate-pulse' : 'border-secondary bg-secondary/20'}`}>
                            {charName && info ? (
                              <>
                                <div className="w-7 h-7 sm:w-10 sm:h-10 opacity-60 grayscale rounded-md shrink-0 bg-primary/10 relative overflow-hidden flex items-center justify-center">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  {info.imageUrl ? (
                                    <img src={info.imageUrl} alt={info.name} className="object-cover w-full h-full rounded-sm absolute inset-0 z-10" />
                                  ) : (
                                    <User className="w-4 h-4 text-primary/40" />
                                  )}
                                </div>
                                <div className="absolute inset-0 bg-red-500/15 flex items-center justify-center pointer-events-none">
                                  <div className="w-full h-0.5 bg-red-500/70 rotate-45 absolute" />
                                </div>
                                <span className="font-bold text-[11px] sm:text-sm truncate min-w-0 flex-1 z-10">{info.name}</span>
                              </>
                            ) : (
                              <span className="text-xs sm:text-sm text-muted-foreground mx-auto">{isEn ? "Ban" : "BAN"}</span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>

            </CardContent>
          </Card>

          {/* Win Rate Prediction (Done Phase) */}
          {phase === "done" && (
            <Card className="col-span-1 md:col-span-2 shadow-lg border-primary/20 bg-secondary/20">
              <CardContent className="p-6 sm:p-8 flex flex-col items-center justify-center space-y-4">
                <div className="flex items-center gap-3 text-primary">
                  <Trophy className="w-8 h-8 text-yellow-500" />
                  <h2 className="text-2xl font-bold">{isEn ? "Draft Advantage (Estimate)" : "編成有利度（参考値）"}</h2>
                </div>
                <div className="relative">
                  <svg className="w-48 h-48 transform -rotate-90">
                    <circle cx="96" cy="96" r="80" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-muted/20" />
                    <circle
                      cx="96" cy="96" r="80" stroke="currentColor" strokeWidth="12" fill="transparent"
                      strokeDasharray="502"
                      strokeDashoffset={502 - (502 * predictionStats.winRate) / 100}
                      className={predictionStats.winRate >= 50 ? "text-blue-500 transition-all duration-1000 ease-out" : "text-red-500 transition-all duration-1000 ease-out"}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-5xl font-extrabold tabular-nums">{predictionStats.winRate}%</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 w-full max-w-md bg-secondary/30 p-3 rounded-lg border border-primary/10 text-center">
                  <div className="space-y-1">
                    <div className="text-[10px] text-muted-foreground font-medium">{isEn ? "Map Fit" : "マップ適性"}</div>
                    <div className="text-xs font-bold text-foreground tabular-nums">
                      {predictionStats.allyEnvAvg.toFixed(1)} vs {predictionStats.enemyEnvAvg.toFixed(1)}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] text-muted-foreground font-medium">{isEn ? "Matchup Edge" : "対面相性優位"}</div>
                    <div className={`text-xs font-bold tabular-nums ${predictionStats.matchupAdvantage >= 0 ? 'text-blue-500' : 'text-red-500'}`}>
                      {formatSignedPercentagePoints(predictionStats.matchupAdvantage)}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] text-muted-foreground font-medium">{isEn ? "Team Synergy" : "味方シナジー"}</div>
                    <div className={`text-xs font-bold tabular-nums ${predictionStats.allySynergyTotal >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {predictionStats.allySynergyTotal >= 0 ? `+${predictionStats.allySynergyTotal.toFixed(1)}%` : `${predictionStats.allySynergyTotal.toFixed(1)}%`}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground text-center max-w-[340px]">
                  {isEn
                    ? "Estimated from aggregate Ranked scores and not a guaranteed win probability. Matchup and synergy values use data from the selected map and mode with shrinkage for smaller samples."
                    : "集計スコアから算出した参考指標です。実際の勝率を保証するものではありません。対面・味方相性も選択したマップ・モードの集計を使用し、少数例は補正しています。"}
                </p>
                <Button className="mt-2" size="lg" onClick={handleReset}>
                  <RefreshCw className="w-4 h-4 mr-2" /> {isEn ? "Start New Draft" : "新しいドラフトを始める"}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right / Mobile Below Board: Suggestions */}
        <div className="lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:row-span-2">
          <Card className="border-primary/40 shadow-lg backdrop-blur-md h-full flex flex-col">
            <CardHeader className="border-b bg-primary/5">
              <CardTitle className="flex items-center gap-2">
                <Target className="w-5 h-5 text-primary" />
                {phase === "ban"
                  ? (isEn ? "Recommended Bans" : "おすすめ BAN")
                  : phase === "pick" && currentTurnTeam !== myTeam
                    ? (isEn ? "Likely Enemy Picks" : "相手の有力 Pick 候補")
                    : (isEn ? "Recommended Picks" : "おすすめ Pick")}
              </CardTitle>
              <CardDescription>
                {phase === "ban"
                  ? (isEn ? "Biggest threats on the current map" : "現在のマップで脅威となるキャラクター")
                  : phase === "pick" && currentTurnTeam !== myTeam
                    ? (isEn ? "Strongest options for the enemy team (click to lock their pick)" : "相手チームの視点で有力な候補（クリックで相手ピックに登録）")
                    : (isEn ? "Scored by map fit, counters, and ally synergy for your team" : "自チーム視点のマップ適性・カウンター・味方シナジーから算出")}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 pt-4 p-0">
              {phase === "done" ? (
                <div className="p-8 text-center text-muted-foreground">
                  {isEn ? "Draft complete. Good luck in your match!" : "ドラフトが完了しました。試合の健闘を祈ります！"}
                  <Button className="mt-4" onClick={handleReset}>{isEn ? "Start New Draft" : "新しいドラフトを始める"}</Button>
                </div>
              ) : phase === "pick" && !detailsReady ? (
                <div className="p-4 text-sm text-muted-foreground" role="status">
                  {detailsError ? <>
                    <p role="alert" className="text-destructive">{detailsError}</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => retryDraftDetails()}>{isEn ? "Retry" : "再試行"}</Button>
                  </> : (isEn ? "Loading data..." : "データ読み込み中...")}
                </div>
              ) : (
                <ScrollArea className="h-[340px] lg:h-[600px] px-3 sm:px-4">
                  <div className="space-y-2.5 sm:space-y-3 pb-4">
                    {suggestions.length === 0 && (
                      <p className="p-4 text-sm text-muted-foreground">
                        {isEn
                          ? "Not enough data to recommend Brawlers for this setup. You can still pick manually below."
                          : "この条件で推薦できる十分なデータがありません。キャラクターは手動で選択できます。"}
                      </p>
                    )}
                    {suggestions.map((sug: any, index: number) => {
                      const info = getBrawlerInfo(sug.name, locale)
                      const excluded = isExcluded(sug.name)
                      return (
                        <button
                          type="button"
                          key={sug.name}
                          disabled={excluded}
                          className="w-full text-left flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 min-h-14 rounded-lg border border-border/60 bg-secondary/20 hover:bg-secondary/40 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          onClick={() => handleSelectCharacter(sug.name)}
                        >
                          <div className="font-black text-base sm:text-lg w-6 text-center text-muted-foreground tabular-nums shrink-0">
                            {index + 1}
                          </div>
                          <div className="w-9 h-9 sm:w-10 sm:h-10 border-2 border-white/15 transition-colors shrink-0 rounded-md bg-primary/10 relative overflow-hidden flex items-center justify-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {info.imageUrl ? (
                              <img src={info.imageUrl} alt={info.name} className="object-cover w-full h-full rounded-sm absolute inset-0 z-10" />
                            ) : (
                              <User className="w-4 h-4 text-primary/40" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="font-bold text-sm truncate flex items-center gap-2">
                              <span>{info.name}</span>
                            </div>

                            {/* スマート推薦タグ群 */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {sug.badges ? (
                                sug.badges.map((b: any, bIdx: number) => {
                                  let badgeStyle = "bg-secondary text-secondary-foreground border-border"
                                  if (b.type === "counter") badgeStyle = "bg-red-500/15 text-red-400 border-red-500/30"
                                  else if (b.type === "synergy") badgeStyle = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                  else if (b.type === "map") badgeStyle = "bg-blue-500/15 text-blue-400 border-blue-500/30"
                                  else if (b.type === "mode") badgeStyle = "bg-purple-500/15 text-purple-400 border-purple-500/30"

                                  return (
                                    <span
                                      key={bIdx}
                                      className={`inline-flex items-center text-[10px] px-1.5 py-0.5 rounded font-medium border ${badgeStyle}`}
                                    >
                                      {b.label}
                                    </span>
                                  )
                                })
                              ) : (
                                <span className="text-xs text-primary font-medium truncate">{sug.reason}</span>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <Badge variant={phase === "ban" ? "destructive" : "default"} className="font-mono tabular-nums text-xs shadow-sm">
                              {isEn ? `${sug.score.toFixed(1)} pts` : `${sug.score.toFixed(1)}点`}
                            </Badge>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Character Pool */}
        {phase !== "done" && (
          <div className="lg:col-span-8 lg:col-start-1">
            <Card className="border-primary/20 shadow-md">
              <CardHeader className="py-3 px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b bg-secondary/10">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm font-bold text-foreground">{isEn ? "Select Brawler" : "キャラクター選択"}</CardTitle>
                  <Badge variant="secondary" className="text-xs font-mono tabular-nums h-5 px-1.5">
                    {filteredBrawlers.length} / {Object.keys(BRAWLER_MAP).length}
                  </Badge>
                </div>

                {/* リアルタイム高速検索バー */}
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 absolute left-3 sm:left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <Input
                    placeholder={isEn ? "Search Brawler (name)..." : "キャラ名検索 (ひらがな/英語)..."}
                    aria-label={isEn ? "Search Brawler" : "キャラ名検索"}
                    value={charSearchQuery}
                    onChange={(e) => setCharSearchQuery(e.target.value)}
                    className="h-11 sm:h-9 pl-9 pr-11 text-base sm:text-xs focus-visible:ring-1"
                  />
                  {charSearchQuery && (
                    <button
                      type="button"
                      aria-label={isEn ? "Clear search" : "検索をクリア"}
                      onClick={() => setCharSearchQuery("")}
                      className="absolute right-0 top-0 h-11 w-11 sm:h-9 sm:w-9 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-3 sm:p-4">
                <ScrollArea className="h-64 sm:h-72 pr-1.5 sm:pr-3">
                  {filteredBrawlers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-48 text-muted-foreground gap-2">
                      <Search className="w-8 h-8 opacity-40" />
                      <p className="text-sm">
                        {isEn
                          ? `No Brawlers found matching "${charSearchQuery}"`
                          : `「${charSearchQuery}」に一致するキャラクターは見つかりませんでした`}
                      </p>
                      <Button variant="ghost" size="sm" onClick={() => setCharSearchQuery("")} className="text-xs">
                        {isEn ? "Clear search" : "検索をクリア"}
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 sm:gap-3">
                      {filteredBrawlers.map(charName => {
                        const info = getBrawlerInfo(charName, locale)
                        const excluded = isExcluded(charName)
                        return (
                          <button type="button" disabled={excluded || (phase === "pick" && !detailsReady)} aria-label={info.name}
                            key={charName}
                            onClick={() => !excluded && handleSelectCharacter(charName)}
                            className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] gap-1 cursor-pointer transition-all hover:scale-105 group ${excluded ? 'opacity-20 cursor-not-allowed grayscale' : ''}`}
                            title={info.name}
                          >
                            <div className="w-9 h-9 sm:w-12 sm:h-12 border-2 border-white/15 group-hover:border-primary transition-colors shrink-0 rounded-md bg-primary/10 relative overflow-hidden flex items-center justify-center shadow-sm">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              {info.imageUrl && (
                                <img
                                  src={info.imageUrl}
                                  alt={info.name}
                                  className="object-cover w-full h-full rounded-sm absolute inset-0 z-10"
                                  onError={(e) => { e.currentTarget.style.display = "none"; e.currentTarget.onerror = null; }}
                                />
                              )}
                              <User aria-hidden="true" className="w-4 h-4 text-primary/40" />
                            </div>
                            <span className="text-[10px] font-medium truncate w-full text-center group-hover:text-primary transition-colors">
                              {info.name}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        )}

      </div>
    </div>
  )
}
