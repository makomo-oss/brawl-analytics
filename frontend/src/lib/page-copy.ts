// Data-backed titles and descriptions shared by Next metadata and the Worker
// head. Each falls back to the static copy when the data cannot support it.
import { getSearchCopy, brawlerSearchCopy } from "./seo"
import type { TierListData } from "./tier-data"
import type { BrawlerPageData } from "./brawler-page-data"
import { conditionCopy, type ConditionIndex, type ConditionPageData } from "./condition-pages"
import { brawlerSummary, clampDescription, conditionCohort, conditionEntryLabel, conditionSummary, summaryCohort, tierSummary } from "./page-insights"
import { jstDate } from "./dates"
import type { Locale } from "./i18n"

type Copy = { title: string; description: string }
const FRESH_MS = 7 * 24 * 60 * 60 * 1000

export const playerCopy: Copy = {
  title: "ブロスタ戦績検索・勝率確認ツール｜プレイヤー名・タグで無料分析",
  description: "登録不要・無料。ブロスタのプレイヤー名やタグから戦績・勝率・トロフィー・ガチバトル成績・バトル履歴を即確認。戦績の見方や直近7・30・60日のキャラ・モード別勝率分析、クラブ検索、自動同期に対応。",
}
export const playerCopyEn: Copy = getSearchCopy("en").player

export function getPlayerCopy(locale: Locale = "ja"): Copy {
  return locale === "en" ? playerCopyEn : playerCopy
}

export const companionCopy: Copy = getSearchCopy("ja").companion
export function getCompanionCopy(locale: Locale = "ja"): Copy {
  return getSearchCopy(locale).companion
}

function isFresh(iso: string | undefined, now: number) {
  if (!iso) return false
  const stamp = Date.parse(iso)
  return Number.isFinite(stamp) && now - stamp < FRESH_MS && stamp <= now + 60 * 60 * 1000
}

export function tierCopy(data: TierListData | null | undefined, now: number, gachiData?: TierListData | null, locale: Locale = "ja"): Copy {
  const fallback = getSearchCopy(locale).tier
  const date = jstDate(data?.updated_at, locale)
  const fresh = date && isFresh(date.iso, now)
  const summary = tierSummary(data, "global", undefined, undefined, locale)
  if (!summary) return fallback
  const [first, second, third] = summary.top
  const gachiTop = tierSummary(gachiData, "gachi", undefined, undefined, locale)?.top[0]
  if (locale === "en") {
    const title = fresh ? `Brawl Stars Tier List & Meta Rankings (${date.short} Update)` : fallback.title
    const gachiText = gachiTop ? ` Ranked #1: ${gachiTop.name}.` : ""
    return {
      title,
      description: clampDescription(
        `Updated ${summary.date.short}: #1 ${first.name} (Tier ${first.tier}, ${first.winRate.toFixed(1)}% WR), #2 ${second.name}, #3 ${third.name}.${gachiText} Built daily from ${summary.analyzedMatches.toLocaleString("en-US")} official matches over the last ${summary.windowDays} days.`,
        158,
      ),
    }
  }
  const title = fresh ? `【ブロスタ】最強キャラランキング・ティア表【${date.short}最新】` : fallback.title
  const gachiText = gachiTop ? `ガチバトル1位は${gachiTop.name}。` : ""
  return { title, description: clampDescription(`【${summary.date.short}最新】現環境1位は${first.name}（Tier ${first.tier}・勝率${first.winRate.toFixed(1)}%）、2位${second.name}、3位${third.name}。${gachiText}直近${summary.windowDays}日・${summary.analyzedMatches.toLocaleString("ja-JP")}件の公式対戦データから勝率・使用率で毎日更新。`, 150) }
}

export function brawlerCopy(data: BrawlerPageData, locale: Locale = "ja"): Copy {
  const brawlerName = locale === "en" ? data.name : data.nameJa
  const base = brawlerSearchCopy(brawlerName, locale)
  const type = summaryCohort(data)
  const summary = brawlerSummary(data, locale)
  if (!type || !summary) return base
  if (locale === "en") {
    const tier = `${type === "gachi" ? "Ranked Tier" : "Tier"} ${data.cohorts[type].tier}`
    return {
      title: `${brawlerName} (${tier}) – Win Rate, Counters & Best Maps`,
      description: clampDescription(summary.text, 158),
    }
  }
  const tier = `${type === "gachi" ? "ガチTier" : "Tier"} ${data.cohorts[type].tier}`
  return { title: `ブロスタ ${data.nameJa}【${tier}】評価・勝率・対策・おすすめマップ`, description: clampDescription(summary.text, 150) }
}

export function conditionPageCopy(data: ConditionPageData, now = Date.now(), locale: Locale = "ja"): Copy {
  const base = conditionCopy(data.entry, locale)
  const summary = conditionSummary(data, locale)
  if (!summary) return base
  const fresh = isFresh(summary.date.iso, now)
  const primary = conditionCohort(data)
  const primaryRows = data.cohorts[primary].rows
    .filter(row => row.sample_sufficient && Number.isFinite(row.win_rate))
  const gachiRows = primary === "global"
    ? data.cohorts.gachi.rows.filter(row => row.sample_sufficient && Number.isFinite(row.win_rate))
    : []

  if (locale === "en") {
    const label = conditionEntryLabel(data.entry, "en")
    const title = data.entry.kind === "modes"
      ? (fresh ? `Best Brawlers for ${label} (${summary.date.short}) – Tier List` : `Best Brawlers for ${label} – Win Rates & Meta Rankings`)
      : (fresh ? `Best Brawlers for ${label} (${summary.date.short}) – Map Guide` : `Best Brawlers for ${label} – Win Rates & Top Picks`)
    const topSnippet = primaryRows.length
      ? `Updated ${summary.date.short}: Top picks for ${label} are #1 ${primaryRows[0].name} (${primaryRows[0].win_rate.toFixed(1)}% WR)${primaryRows[1] ? `, #2 ${primaryRows[1].name}` : ""}${primaryRows[2] ? `, #3 ${primaryRows[2].name}` : ""}.${gachiRows[0] ? ` Ranked #1: ${gachiRows[0].name}.` : ""} Compare All Matches and Ranked win rates.`
      : `${summary.text} Compare All Matches and Ranked win & use rates.`
    return { title, description: clampDescription(topSnippet, 158) }
  }

  const modeLabel = data.entry.slug === "solo-showdown" ? "ソロバトルロイヤル（ソロ）" : data.entry.label
  const title = data.entry.kind === "modes"
    ? (fresh ? `ブロスタ ${modeLabel}の最強キャラランキング【${summary.date.short}最新】` : `ブロスタ ${modeLabel}の最強キャラランキング｜勝率・おすすめ`)
    : (fresh ? `【ブロスタ】${data.entry.label}の最強キャラ・おすすめ編成【${summary.date.short}最新】` : `【ブロスタ】${data.entry.label}の最強キャラ・おすすめ編成｜勝率ランキング`)
  const topSnippet = primaryRows.length
    ? `【${summary.date.short}更新】${data.entry.label}の1位は${primaryRows[0].nameJa}（勝率${primaryRows[0].win_rate.toFixed(1)}%）${primaryRows[1] ? `、2位${primaryRows[1].nameJa}` : ""}${primaryRows[2] ? `、3位${primaryRows[2].nameJa}` : ""}。${gachiRows[0] ? `ガチバトル1位は${gachiRows[0].nameJa}。` : ""}全体・ガチバトル別の勝率と使用率を比較できます。`
    : `${summary.text}全体とガチバトルの勝率・使用率を比較できます。`
  return { title, description: clampDescription(topSnippet, 150) }
}

export function conditionHubCopy(kind: "modes" | "maps", index?: ConditionIndex | null, locale: Locale = "ja"): Copy {
  const total = index?.[kind]?.length || 0
  if (locale === "en") {
    if (kind === "maps") {
      return {
        title: "Best Brawlers by Map | Brawl Stars Map Tier Lists",
        description: total
          ? `Compare live win rates, use rates, and top Brawler picks across all ${total} Brawl Stars maps for both All Matches and Ranked.`
          : "Compare Brawler win rates and use rates across Brawl Stars maps.",
      }
    }
    return {
      title: "Best Brawlers by Game Mode | Brawl Stars Mode Tier Lists",
      description: total
        ? `Compare live win rates, use rates, and top Brawler picks across all ${total} Brawl Stars game modes including Brawl Ball, Knockout, Gem Grab, and Showdown.`
        : "Compare Brawler win rates and use rates across Brawl Stars game modes.",
    }
  }
  if (kind === "maps") {
    return {
      title: "ブロスタ マップ・ステージ別最強キャラランキング",
      description: total
        ? `ブロスタの全${total}マップ（ステージ）について、全体とガチバトルのおすすめ最強キャラ・勝率・使用率ランキングを対戦データで比較できます。`
        : "マップ・ステージ別のキャラ勝率・使用率ランキング。",
    }
  }
  return {
    title: "ブロスタ モード別最強キャラランキング｜全モード勝率比較",
    description: total
      ? `ブロスタの全${total}モード（ソロバトルロイヤル・ブロストライカー・ノックアウト等）について、全体とガチバトルの最強キャラ・勝率・使用率を比較できます。`
      : "モード別のキャラ勝率・使用率ランキング。",
  }
}
