// FAQ text is shown on the page and mirrored into FAQPage JSON-LD from the
// same items, so the two can never disagree.
import type { TierListData } from "./tier-data"
import type { BrawlerPageData } from "./brawler-page-data"
import { conditionPath, type ConditionPageData } from "./condition-pages"
import { translateMap, translateMode } from "./translations"
import { COHORT_LABEL, COHORT_LABEL_EN, bestMode, conditionCohort, conditionEntryLabel, summaryCohort, type TierSummary } from "./page-insights"
import type { Locale } from "./i18n"

export interface FaqLink { href: string; label: string }
export interface FaqItem { question: string; answer: string; links?: FaqLink[] }

export const PLAYER_FAQ: FaqItem[] = [
  { question: "ブロスタの戦績はどうやって確認できますか？", answer: "このページでプレイヤー名かプレイヤータグ（#から始まる英数字）を入力して検索すると、登録不要・無料で公式APIからトロフィー、ガチバトルのスコア、最近のバトル履歴を取得して表示します。クラブ検索に切り替えると、クラブのメンバーも確認できます。" },
  { question: "プレイヤー名だけで検索できますか？（タグがわからない場合）", answer: "ブロラボに記録済みのプレイヤーであれば、ゲーム内のプレイヤー名を入力して候補から選択できます。まだ記録されていないアカウントは仕様上名前検索に出ないため、初回のみ「#」から始まるプレイヤータグで検索してください。一度タグで検索すると、次回からは名前でも検索できるようになります。" },
  { question: "ブロスタの戦績の見方・確認できる項目は？", answer: "検索結果では現在のトロフィー、最高トロフィー、ガチバトルの現在・最高ランク、直近のバトル履歴、キャラ別の勝率・トロフィー、モード・マップ別の勝率を確認できます。戦績を同期すると直近7・30・60日の勝率推移や全体平均との差も比較できます。" },
  { question: "プレイヤータグはどこで確認できますか？", answer: "ゲーム内のホーム画面左上から自分のプロフィールを開くと、アイコンの下（名前の近く）に「#」から始まるプレイヤータグが表示されます。名前検索で出てこない場合は、このタグを入力して検索してください。" },
  { question: "勝率はどのように計算していますか？", answer: "勝率は「勝ち ÷（勝ち＋負け）」で計算し、引き分けは含めません。試合数による振れを示す目安幅（Wilsonの95%区間）も表示し、10試合未満の成績は参考値として扱います。同じ条件の全体平均との差も確認できます。" },
  { question: "ブロスタの内部レートは確認できますか？", answer: "Brawl Stars公式APIでは非公開の内部レート（MMR）自体は提供されていないため、直接の数値確認はできません。ブロラボでは代わりにガチバトルの現在・最高ランク、トロフィー推移、直近の勝率と全体平均差から実力の傾向を確認できます。" },
  { question: "どの期間の戦績を分析できますか？", answer: "同期して保存した戦績を、直近7日・30日・60日から選んで、キャラ・モード・マップ別に分析できます。保存済みの戦績が多い場合は最新10,000試合までを分析し、60日より古い記録は削除されます。" },
  { question: "自動で戦績を記録できますか？", answer: "プレイヤーページで自動同期をONにすると、サイトを閉じていても一定間隔で戦績を取得して蓄積します。OFFにすると自動取得は止まります。" },
]

export const PLAYER_FAQ_EN: FaqItem[] = [
  { question: "How do I check my Brawl Stars stats?", answer: "Enter your in-game player name or player tag (starting with #) on this page. BRAWL LAB pulls your trophies, Ranked standing, and recent battle log directly from the official API for free—no account needed. You can also switch to Club Search to inspect club rosters." },
  { question: "Can I search by player name only if I don't know my tag?", answer: "If your profile is already indexed in BRAWL LAB, just type your in-game name and pick it from the suggestions. Because Brawl Stars doesn't offer a public name-lookup endpoint, brand-new profiles need one initial lookup using their # player tag—after that, name search works automatically." },
  { question: "What stats can I see on a player profile?", answer: "You'll see current and highest trophies, current and peak Ranked tier, recent battle logs, Brawler-level win rates and trophies, plus mode and map breakdowns. Syncing your log unlocks 7-, 30-, and 60-day trends alongside comparisons against the global average." },
  { question: "Where do I find my player tag?", answer: "Open Brawl Stars, tap your profile icon in the top-left corner of the home screen, and look right below your avatar for the alphanumeric tag starting with #." },
  { question: "How is win rate calculated?", answer: "Win rate is calculated as Wins ÷ (Wins + Losses), excluding draws. We also display a 95% Wilson confidence interval to reflect sample size, treat samples under 10 matches as provisional, and show the delta versus the global average under the same conditions." },
  { question: "Can I check my hidden MMR?", answer: "The official Brawl Stars API does not expose hidden MMR directly. Instead, BRAWL LAB helps you gauge real performance through current and peak Ranked tiers, trophy progression, and recent win rate compared to the global baseline." },
  { question: "What time ranges can I analyze?", answer: "Synced battle logs can be analyzed across the last 7, 30, or 60 days by Brawler, mode, and map. Up to the latest 10,000 matches are analyzed per profile, and records older than 60 days are automatically pruned." },
  { question: "Can BRAWL LAB track my matches automatically?", answer: "Yes. Enable Auto-Sync on your player page and BRAWL LAB will periodically fetch and store your recent battles even while the site is closed. Turn it off anytime to stop background syncing." },
]

export function getPlayerFaq(locale: Locale = "ja"): FaqItem[] {
  return locale === "en" ? PLAYER_FAQ_EN : PLAYER_FAQ
}

export function brawlersDirectoryFaq(totalCount: number, locale: Locale = "ja"): FaqItem[] {
  if (locale === "en") {
    return [
      {
        question: "How many Brawlers are tracked on BRAWL LAB?",
        answer: totalCount > 0
          ? `We currently track all ${totalCount} Brawlers with recorded match data. Newly released Brawlers are automatically added to the directory and given dedicated stat pages as soon as official API match data comes in.`
          : "We track every Brawler with recorded match data. Newly released Brawlers are added automatically once official API data appears.",
      },
      {
        question: "Can I filter by rarity or sort by win rate?",
        answer: "Yes. Combine rarity filters (Ultra Legendary, Legendary, Mythic, Epic, etc.) with sort options (name, win rate, use rate, or rarity, each high-to-low or low-to-high) across both All Matches and Ranked (Mythic+).",
        links: [{ href: "/tier", label: "Live Tier List" }],
      },
      {
        question: "Where can I check a Brawler's counters and best maps?",
        answer: "Click any Brawler card to open their full breakdown: live Tier, win rate, use rate, best game modes, top maps, favorable matchups, hardest counters, and best teammate synergies.",
        links: [{ href: "/maps", label: "Best Brawlers by Map" }, { href: "/modes", label: "Best Brawlers by Mode" }],
      },
    ]
  }
  return [
    {
      question: "ブロスタのキャラクターは現在何体掲載されていますか？",
      answer: totalCount > 0
        ? `現在、対戦データが記録されている全${totalCount}体のキャラクターを掲載しています。新キャラも公式APIの対戦データが記録され次第、自動的に一覧と個別分析ページが追加されます。`
        : "対戦データが記録されている全キャラクターを掲載しています。新キャラも公式APIのデータが記録され次第、自動的に追加されます。",
    },
    {
      question: "レア度別や勝率順でキャラを比較できますか？",
      answer: "はい。レア度フィルター（ウルトラレジェンド・レジェンド・ウルトラレア等）と並び替え（名前・勝率・使用率・レア度。それぞれ高い順と低い順を切り替え可）を組み合わせて、全体またはガチバトル（エリート以上）の成績を比較できます。",
      links: [{ href: "/tier", label: "最強キャラランキング（Tier表）" }],
    },
    {
      question: "キャラごとの対策やおすすめマップはどこで確認できますか？",
      answer: "一覧から各キャラのカードを選ぶと、Tier・勝率・使用率に加えて、得意なモード、おすすめマップ、有利な敵キャラ、対策となるカウンター（苦手な相手）、相性のよい味方までまとめて確認できます。",
      links: [{ href: "/maps", label: "マップ別ランキング" }, { href: "/modes", label: "モード別ランキング" }],
    },
  ]
}

export const COMPANION_FAQ: FaqItem[] = [
  { question: "BAN・ピックツールの使い方は？", answer: "モード、マップ、自チーム、先攻チームを選んで「ドラフトを開始する」を押します。味方と敵のBANを入力したあと、ピック順に沿って味方・敵のキャラを選ぶと、その時点のおすすめ候補を表示します。" },
  { question: "おすすめキャラは何をもとに選んでいますか？", answer: "ガチバトル（エリート以上）の直近の対戦データをもとに、選んだマップ・モードでの強さ、すでに選ばれた敵へのカウンター、味方との相性を組み合わせて候補を並べています。" },
  { question: "先攻・後攻のピック順（1-2-2-1）や6BANに対応していますか？", answer: "はい。味方3体・敵3体のBAN入力と、先攻・後攻に応じた1-2-2-1順のピック進行に対応しています。途中で1つ戻す・リセットもでき、完了後は編成の勝率予測も表示します。" },
  { question: "無料で登録なしで使えますか？", answer: "はい。アカウント登録やログインは不要で、スマートフォン・PCのブラウザーからすべての機能を無料で利用できます。" },
]

export const COMPANION_FAQ_EN: FaqItem[] = [
  { question: "How do I use the Ranked Draft Companion?", answer: "Choose the game mode, map, your team side, and which team has first pick, then hit Start Draft. Enter both teams' bans and follow the pick order—recommendations update live after every pick." },
  { question: "How are Brawler recommendations calculated?", answer: "Recommendations combine recent Ranked (Mythic+) match data for the selected map and mode with head-to-head counter win rates against locked enemy picks and synergy scores with your allies." },
  { question: "Does it support 6 bans and the 1-2-2-1 Ranked draft order?", answer: "Yes. It supports 3 ally bans, 3 enemy bans, and the full 1-2-2-1 pick sequence for both first-pick and second-pick sides—with undo, reset, and a projected team win rate once the draft finishes." },
  { question: "Is it completely free without signing up?", answer: "Yes. Every feature works right in your mobile or desktop browser for free with no login required." },
]

export function getCompanionFaq(locale: Locale = "ja"): FaqItem[] {
  return locale === "en" ? COMPANION_FAQ_EN : COMPANION_FAQ
}

function positiveFinite(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null
  return value
}

export function tierFaq(
  summary: TierSummary | null,
  data: TierListData | null | undefined,
  gachiSummary: TierSummary | null = null,
  locale: Locale = "ja",
): FaqItem[] {
  const metrics: Record<string, unknown> = data?.metrics || {}
  const minimum = positiveFinite(metrics.minimum_matches)
  const windowDays = positiveFinite(metrics.analysis_window_days) ?? 60
  const recent = positiveFinite(metrics.recent_window_days)
  const winWeight = positiveFinite(metrics.win_weight)
  const usageWeight = positiveFinite(metrics.usage_weight)
  const items: FaqItem[] = []

  if (locale === "en") {
    if (summary) {
      const [first, second, third] = summary.top
      items.push({
        question: "Who is the best Brawler in Brawl Stars right now?",
        answer: `As of ${summary.date.long}, the #1 Brawler in ${COHORT_LABEL_EN[summary.cohort]} is ${first.name} (Tier ${first.tier}, ${first.winRate.toFixed(1)}% WR), followed by #2 ${second.name} and #3 ${third.name}. Rankings refresh twice daily as new match data rolls in.`,
        links: [first, second, third].map(row => ({ href: `/brawlers/${row.slug}`, label: `${row.name} Stats` })),
      })
    }
    if (gachiSummary && gachiSummary.top.length >= 3) {
      const [first, second, third] = gachiSummary.top
      items.push({
        question: "Who are the strongest Brawlers in Ranked (Mythic+) right now?",
        answer: `As of ${gachiSummary.date.long}, the top Ranked (Mythic+) Brawlers are #1 ${first.name} (Tier ${first.tier}, ${first.winRate.toFixed(1)}% WR), #2 ${second.name}, and #3 ${third.name}. Use our Draft Companion to see map-specific bans and counters.`,
        links: [...[first, second, third].map(row => ({ href: `/brawlers/${row.slug}`, label: `${row.name} Stats` })), { href: "/companion", label: "Draft Companion" }],
      })
    }
    const weights = winWeight !== null && usageWeight !== null
      ? `a weighted score combining ${Math.round(winWeight * 100)}% win rate and ${Math.round(usageWeight * 100)}% use rate`
      : "a combined win-rate and use-rate score"
    items.push(
      { question: "How are Tiers calculated?", answer: `Each Brawler is ranked using ${weights}, anchored to how well they outperform the average in the same mode and map. Small samples are shrunk conservatively${minimum !== null ? `, and Brawlers with fewer than ${minimum} matches are marked "Low Sample" instead of receiving a tier` : ""}.` },
      { question: "What time window does the data cover?", answer: `We aggregate match logs from the last ${windowDays} days${recent !== null ? ` with heavier weight on the most recent ${recent} days` : ""}. Snapshots update twice daily (around 04:00 and 16:00 JST / 19:00 and 07:00 UTC).` },
      { question: "What is the difference between All Matches and Ranked Tiers?", answer: "All Matches covers every recorded battle across trophy and event queues. Ranked (Mythic+) isolates Mythic-and-above Ranked matches and lets you filter by rank bracket, mode, and map." },
    )
    return items
  }

  if (summary) {
    const [first, second, third] = summary.top
    items.push({ question: "今、ブロスタで一番強いキャラは誰ですか？", answer: `${summary.date.long}時点の${COHORT_LABEL[summary.cohort]}Tierでは、1位が${first.name}（Tier ${first.tier}・勝率${first.winRate.toFixed(1)}%）、2位が${second.name}、3位が${third.name}です。順位は毎日の集計で変わります。`,
      links: [first, second, third].map(row => ({ href: `/brawlers/${row.slug}`, label: `${row.name}の評価` })) })
  }
  if (gachiSummary && gachiSummary.top.length >= 3) {
    const [first, second, third] = gachiSummary.top
    items.push({
      question: "現環境のガチバトル（エリート以上）で最強のキャラは？",
      answer: `${gachiSummary.date.long}時点の${COHORT_LABEL.gachi}Tierでは、1位が${first.name}（Tier ${first.tier}・勝率${first.winRate.toFixed(1)}%）、2位が${second.name}、3位が${third.name}です。マップ別の編成候補はBAN・ピックツールでも確認できます。`,
      links: [...[first, second, third].map(row => ({ href: `/brawlers/${row.slug}`, label: `${row.name}の評価` })), { href: "/companion", label: "BAN・ピックツール" }],
    })
  }
  const weights = winWeight !== null && usageWeight !== null ? `勝率を${Math.round(winWeight * 100)}%、使用率を${Math.round(usageWeight * 100)}%の重みで組み合わせたスコア` : "勝率と使用率を組み合わせたスコア"
  items.push(
    { question: "Tierはどのように決めていますか？", answer: `記録された対戦データから、同じモード・マップの平均と比べた勝ちやすさを中心に、${weights}で順位を付けています。試合数が少ないキャラは評価を控えめにし${minimum !== null ? `、${minimum}件未満のキャラは「データ不足」としてTierを付けません` : ""}。` },
    { question: "どの期間のデータを集計していますか？", answer: `直近${windowDays}日のプレイヤー戦績を集計し${recent !== null ? `、特に直近${recent}日のデータを重視しています` : "ています"}。集計は1日2回（日本時間の4時ごろと16時ごろ）更新されます。` },
    { question: "全体Tierとガチバトル Tierの違いは？", answer: "全体Tierは記録されたすべての対戦が対象です。ガチバトル Tierはエリート以上のプレイヤーによるガチバトルだけを集計し、ランク帯・モード・マップ別にも絞り込めます。" },
  )
  return items
}

export function conditionFaq(data: ConditionPageData, locale: Locale = "ja"): FaqItem[] {
  const items: FaqItem[] = []
  const primary = conditionCohort(data)
  const topOf = (type: "global" | "gachi") => data.cohorts[type].rows.filter(row => row.sample_sufficient && Number.isFinite(row.win_rate)).slice(0, 3)
  const primaryTop = topOf(primary)
  const windowDays = data.cohorts[primary].windowDays || 60

  if (locale === "en") {
    const label = conditionEntryLabel(data.entry, "en")
    if (primaryTop.length) {
      items.push({
        question: `Who are the best Brawlers on ${label}?`,
        answer: `In ${COHORT_LABEL_EN[primary]}, the top performers are ${primaryTop.map((row, i) => `#${i + 1} ${row.name} (${row.win_rate.toFixed(1)}% WR across ${row.total_matches.toLocaleString("en-US")} matches)`).join(", ")}. High-use-rate leaders make reliable first picks, while lower-use, high-win-rate Brawlers shine as late-draft counters. Rankings update twice daily.`,
        links: [...primaryTop.map(row => ({ href: `/brawlers/${row.slug}`, label: `${row.name} Stats` })), { href: "/guides/how-to-read-tier-and-winrate", label: "How to Read Tier Lists" }],
      })
    }
    if (primary === "global") {
      const gachiTop = topOf("gachi")
      if (gachiTop.length) {
        items.push({
          question: `Who should I pick on ${label} in Ranked?`,
          answer: `In ${COHORT_LABEL_EN.gachi}, ${gachiTop.map((row, i) => `#${i + 1} ${row.name} (${row.win_rate.toFixed(1)}% WR)`).join(", ")} lead the board. In a live 1-2-2-1 draft, pair top win-rate picks with smart bans, safe early picks, and targeted late counters.`,
          links: [...gachiTop.map(row => ({ href: `/brawlers/${row.slug}`, label: row.name })), { href: "/companion", label: "Draft Companion" }, { href: "/guides/ranked-ban-pick-basics", label: "Ranked Draft Guide" }],
        })
      }
    }
    if (data.entry.kind === "maps" && data.entry.modeIds.length) {
      const modeLinks = data.entry.modeIds.flatMap(id => {
        const href = conditionPath("modes", id)
        return href ? [{ href, label: `${translateMode(id, "en")} Rankings` }] : []
      })
      const hasGachi = data.cohorts.gachi.rows.length > 0
      const cohortNote = hasGachi
        ? "We track both All Matches (including Trophy League) and Ranked (Mythic+) separately so you can tailor bans and picks to each meta."
        : "Data currently reflects All Matches; check top Brawlers' ranges and roles to match the map's wall and bush layout."
      items.push({
        question: `Which game mode is ${label} played in?`,
        answer: `${label} is a ${data.entry.modeIds.map(id => translateMode(id, "en")).join(" / ")} map. ${cohortNote}`,
        links: [...modeLinks, { href: "/maps", label: "All Maps" }, { href: "/guides/map-geometry-and-team-comp", label: "Map Layout & Team Comps" }],
      })
    }
    items.push({
      question: `How are ${label} rankings calculated?`,
      answer: `Rankings use official Brawl Stars API battle logs from the last ${windowDays} days (weighted toward the latest 30 days) and sort Brawlers by Tier Score combining win rate and use rate. All Matches and Ranked (Mythic+) are separated, and low-sample Brawlers are flagged as provisional. Updated twice daily.`,
      links: [{ href: "/about", label: "Methodology" }, { href: "/tier", label: "Overall Tier List" }, { href: "/guides/how-to-read-tier-and-winrate", label: "Reading Stats Guide" }],
    })
    return items
  }

  const label = data.entry.label
  if (primaryTop.length) {
    items.push({
      question: `${label}の最強キャラは誰ですか？`,
      answer: `${COHORT_LABEL[primary]}の対戦データでは、${primaryTop.map((row, i) => `${i + 1}位が${row.nameJa}（勝率${row.win_rate.toFixed(1)}%・${row.total_matches.toLocaleString("ja-JP")}件）`).join("、")}です。使用率も高い上位キャラは先出しでも安定しやすく、使用率が控えめで勝率が高いキャラは相手構成やマップ構造に刺さる後出し枠として活躍します。順位は1日2回の集計で更新されます。`,
      links: [...primaryTop.map(row => ({ href: `/brawlers/${row.slug}`, label: `${row.nameJa}の評価` })), { href: "/guides/how-to-read-tier-and-winrate", label: "Tier表・勝率の読み方" }],
    })
  }
  if (primary === "global") {
    const gachiTop = topOf("gachi")
    if (gachiTop.length) {
      items.push({
        question: `${label}のガチバトルおすすめキャラは？`,
        answer: `${COHORT_LABEL.gachi}では、${gachiTop.map((row, i) => `${i + 1}位が${row.nameJa}（勝率${row.win_rate.toFixed(1)}%）`).join("、")}が上位です。実際の1-2-2-1ドラフトでは勝率上位をそのまま並べるだけでなく、BAN候補の整理・先出しでの汎用性・後出しカウンターと味方シナジーの噛み合わせまで確認すると勝率が安定します。`,
        links: [...gachiTop.map(row => ({ href: `/brawlers/${row.slug}`, label: row.nameJa })), { href: "/companion", label: "BAN・ピックツール" }, { href: "/guides/ranked-ban-pick-basics", label: "ガチバトルBAN・ピック基本戦略" }],
      })
    }
  }
  if (data.entry.kind === "maps" && data.entry.modeIds.length) {
    const modeLinks = data.entry.modeIds.flatMap(id => {
      const href = conditionPath("modes", id)
      return href ? [{ href, label: `${translateMode(id)}のランキング` }] : []
    })
    const hasGachi = data.cohorts.gachi.rows.length > 0
    const cohortNote = hasGachi
      ? "全体（トロフィー戦を含む）とガチバトル（エリート以上）の両方の実績を集計しており、環境の違いを比較しながらピックやBANを組み立てられます。"
      : "主に全体集計の対戦データをもとに掲載しており、上位キャラの射程帯や役割を確認するとマップの壁・草むら構造に合った編成を組みやすくなります。"
    items.push({
      question: `${label}はどのモードのマップですか？`,
      answer: `${label}は${data.entry.modeIds.map(id => translateMode(id)).join("・")}のマップです。${cohortNote}`,
      links: [...modeLinks, { href: "/maps", label: "マップ一覧" }, { href: "/guides/map-geometry-and-team-comp", label: "マップ構造別の編成論" }],
    })
  }
  items.push({
    question: `${label}のランキングはどのように集計していますか？`,
    answer: `Brawl Stars公式APIの直近${windowDays}日の対戦記録（直近30日を重視）から、勝率と使用率を組み合わせたTierスコア順に並べています。全体とガチバトル（エリート以上）は母集団を分け、試合数が少ないキャラは上振れを抑えて参考値扱いとすることで、実戦で再現性の高い順位を1日2回更新しています。`,
    links: [{ href: "/about", label: "集計方法を見る" }, { href: "/tier", label: "最強キャラランキング（Tier表）" }, { href: "/guides/how-to-read-tier-and-winrate", label: "統計データの見方ガイド" }],
  })
  return items
}

export function brawlerFaq(data: BrawlerPageData, locale: Locale = "ja"): FaqItem[] {
  const type = summaryCohort(data)
  const items: FaqItem[] = []
  const source = type || (data.cohorts.global.stats ? "global" : "gachi")
  const cohort = data.cohorts[source]

  if (locale === "en") {
    const name = data.name
    if (type) {
      const c = data.cohorts[type]
      const stats = c.stats!
      if (Number.isFinite(stats.win_rate) && Number.isFinite(stats.use_rate) && Number.isFinite(stats.total_matches)) {
        const rank = Number.isFinite(stats.rank_position) ? ` (#${stats.rank_position})` : ""
        items.push({
          question: `Is ${name} good in Brawl Stars right now?`,
          answer: `In ${COHORT_LABEL_EN[type]}, ${name} is Tier ${c.tier}${rank} with a ${stats.win_rate.toFixed(1)}% win rate and ${stats.use_rate.toFixed(2)}% use rate (${stats.total_matches.toLocaleString("en-US")} matches over the last ${c.windowDays} days). Check both use rate and map/mode spreads to see whether ${name} is a safe all-rounder or a situational specialist.`,
          links: [{ href: "/tier", label: "Live Tier List" }, { href: "/guides/how-to-read-tier-and-winrate", label: "How to Read Tier Lists" }],
        })
      }
      if (type === "global" && data.cohorts.gachi.stats?.sample_sufficient === true && data.cohorts.gachi.tier !== "N/A") {
        const gachi = data.cohorts.gachi
        const gStats = gachi.stats!
        if (Number.isFinite(gStats.win_rate) && Number.isFinite(gStats.use_rate) && Number.isFinite(gStats.total_matches)) {
          const gRank = Number.isFinite(gStats.rank_position) ? ` (#${gStats.rank_position})` : ""
          items.push({
            question: `Is ${name} strong in Ranked?`,
            answer: `In ${COHORT_LABEL_EN.gachi}, ${name} ranks Tier ${gachi.tier}${gRank} with a ${gStats.win_rate.toFixed(1)}% win rate and ${gStats.use_rate.toFixed(2)}% use rate (${gStats.total_matches.toLocaleString("en-US")} matches). Because bans and late counters matter heavily at Mythic+, weigh map fit and bad matchups before early-picking.`,
            links: [{ href: "/companion", label: "Draft Companion" }, { href: "/guides/ranked-ban-pick-basics", label: "Ranked Draft Guide" }],
          })
        }
      }
    }
    const scopeEn = source === "gachi" ? "Ranked (Mythic+)" : "All Matches"
    const counters = cohort.unfavorable.filter(row => Number.isFinite(row.win_rate) && Number.isFinite(row.matches)).slice(0, 3)
    if (counters.length) {
      items.push({
        question: `Who counters ${name}?`,
        answer: `Based on ${scopeEn} data, top counters to ${name} include ${counters.map(row => `${row.name} (${name}'s adjusted team WR drops to ${row.win_rate.toFixed(1)}% across ${row.matches.toLocaleString("en-US")} matches)`).join(", ")}. Use these as late counter-picks against ${name} or priority bans when planning to play ${name}.`,
        links: [...counters.map(row => ({ href: `/brawlers/${row.slug}`, label: row.name })), { href: "/guides/matchup-counter-and-synergy", label: "Counters & Matchups Guide" }],
      })
    }
    const maps = cohort.maps.filter(row => Number.isFinite(row.win_rate)).slice(0, 3)
    const mode = bestMode(data, source)
    if (maps.length) {
      items.push({
        question: `What are the best maps for ${name}?`,
        answer: `Ranking well-sampled maps by the lower bound of the 95% win-rate confidence interval, ${name} performs most consistently on ${maps.map(row => `${translateMap(row.id, "en")} (${row.win_rate.toFixed(1)}% WR)`).join(", ")}.${mode ? ` By mode, ${translateMode(mode.id, "en")} offers the most reliable results.` : ""}`,
        links: [{ href: "/maps", label: "Best Brawlers by Map" }, { href: "/guides/map-geometry-and-team-comp", label: "Map Layout & Comps" }],
      })
    }
    const allies = cohort.allies.slice(0, 3)
    if (allies.length) {
      items.push({
        question: `Who are the best teammates for ${name}?`,
        answer: `In ${scopeEn}, ${name} synergizes best with ${allies.map(row => row.name).join(", ")}, lifting team win rate beyond their standalone averages. Pairing them in the 2-3 or 4-5 draft slots helps cover range and role gaps.`,
        links: [...allies.map(row => ({ href: `/brawlers/${row.slug}`, label: row.name })), { href: "/companion", label: "Draft Companion" }],
      })
    }
    return items
  }

  const name = data.nameJa
  if (type) {
    const c = data.cohorts[type]
    const stats = c.stats!
    if (Number.isFinite(stats.win_rate) && Number.isFinite(stats.use_rate) && Number.isFinite(stats.total_matches)) {
      const rank = Number.isFinite(stats.rank_position) ? `（${stats.rank_position}位）` : ""
      items.push({
        question: `${name}は強いですか？`,
        answer: `${COHORT_LABEL[type]}データでは${name}はTier ${c.tier}${rank}で、勝率は${stats.win_rate.toFixed(1)}%、使用率は${stats.use_rate.toFixed(2)}%です（直近${c.windowDays}日・${stats.total_matches.toLocaleString("ja-JP")}件のプレイヤー戦績）。勝率単体だけでなく使用率や95%信頼区間、得意モード・おすすめマップでの偏りも確認すると、汎用ピック向きか特化ピック向きかを判断できます。`,
        links: [{ href: "/tier", label: "最強キャラランキング（Tier表）" }, { href: "/guides/how-to-read-tier-and-winrate", label: "Tier表と勝率の読み方" }],
      })
    }
    if (type === "global" && data.cohorts.gachi.stats?.sample_sufficient === true && data.cohorts.gachi.tier !== "N/A") {
      const gachi = data.cohorts.gachi
      const gStats = gachi.stats!
      if (Number.isFinite(gStats.win_rate) && Number.isFinite(gStats.use_rate) && Number.isFinite(gStats.total_matches)) {
        const gRank = Number.isFinite(gStats.rank_position) ? `（${gStats.rank_position}位）` : ""
        items.push({
          question: `${name}はガチバトルでも強いですか？`,
          answer: `${COHORT_LABEL.gachi}では${name}はTier ${gachi.tier}${gRank}、勝率${gStats.win_rate.toFixed(1)}%・使用率${gStats.use_rate.toFixed(2)}%です（${gStats.total_matches.toLocaleString("ja-JP")}件）。エリート以上ではBANや後出しカウンターの影響が大きいため、マップ適性と苦手対面を踏まえて先出し・後出しを使い分けるのが効果的です。`,
          links: [{ href: "/companion", label: "BAN・ピックツール" }, { href: "/guides/ranked-ban-pick-basics", label: "BAN・ピック基本戦略" }],
        })
      }
    }
  }
  const counters = cohort.unfavorable.filter(row => Number.isFinite(row.win_rate) && Number.isFinite(row.matches)).slice(0, 3)
  if (counters.length) {
    items.push({
      question: `${name}の対策・カウンター（苦手なキャラ）は？`,
      answer: `${cohort.matchupScope}の対戦データでは、${counters.map(row => `${row.nameJa}（敵にいる試合の補正勝率${row.win_rate.toFixed(1)}%・${row.matches.toLocaleString("ja-JP")}件）`).join("、")}が対策として有効なカウンター候補です。勝率は${name}側のチーム成績を示しており、敵に選出されたときの後出し候補や、自分が使う際のBAN・レーン交換の目安として活用できます。`,
      links: [...counters.map(row => ({ href: `/brawlers/${row.slug}`, label: row.nameJa })), { href: "/guides/matchup-counter-and-synergy", label: "対面相性・カウンター解説" }],
    })
  }
  const maps = cohort.maps.filter(row => Number.isFinite(row.win_rate)).slice(0, 3)
  const mode = bestMode(data, source)
  if (maps.length) {
    items.push({
      question: `${name}のおすすめマップは？`,
      answer: `十分なサンプルがあるマップを勝率の95%信頼区間の下限が高い順に並べると、${maps.map(row => `${row.label}（勝率${row.win_rate.toFixed(1)}%）`).join("、")}が安定しておすすめです。${mode ? `モード別では${mode.label}の成績が安定しているため、` : ""}少ない試合数の上振れを避けてトロ上げやガチバトルの選出先を絞る目安にできます。`,
      links: [{ href: "/maps", label: "マップ別ランキング" }, { href: "/guides/map-geometry-and-team-comp", label: "マップ構造と編成のコツ" }],
    })
  }
  const allies = cohort.allies.slice(0, 3)
  if (allies.length) {
    items.push({
      question: `${name}と相性のいい味方は？`,
      answer: `味方にいると単独の勝率以上にチーム全体の勝率が上がりやすいのは、${allies.map(row => row.nameJa).join("、")}です（${cohort.matchupScope}の対戦データ）。射程や役割の弱点を補い合えるため、ガチバトルの2・3番手や4・5番手のセットピックで意識すると編成が安定します。`,
      links: [...allies.map(row => ({ href: `/brawlers/${row.slug}`, label: row.nameJa })), { href: "/companion", label: "BAN・ピックツール" }],
    })
  }
  return items
}

export function faqNode(url: string, items: FaqItem[], locale: Locale = "ja") {
  if (!items.length) return null
  return { "@type": "FAQPage", "@id": `${url}#faq`, url, inLanguage: locale, isPartOf: { "@id": url },
    mainEntity: items.map(item => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })) }
}
