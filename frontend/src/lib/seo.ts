import type { Metadata } from "next";
import type { Locale } from "./i18n";

export const SITE_URL = "https://brawl-lab.sozai-hub.com";

export function siteBrandName(locale: Locale = "ja"): string {
  return locale === "en" ? "BRAWL LAB" : "ブロラボ";
}

// Shared by Next's static pages and the live character-page renderer.
export const searchCopy = {
  home: {
    title: "ブロスタ攻略ツール｜戦績検索・現環境最強キャラ・ピック提案",
    description: "ブロスタ（Brawl Stars）の無料・登録不要の攻略・分析ツール。名前・タグでプレイヤーの戦績、勝率、バトル履歴を検索。現環境の最強キャラランキング・ティア表、マップ・モード別おすすめキャラ、ガチバトルのBAN・ピック提案を対戦データで確認できます。",
  },
  player: {
    title: "ブロスタ戦績検索・勝率確認ツール｜プレイヤー名・タグで無料分析",
    description: "登録不要・無料。ブロスタのプレイヤー名やタグから戦績・勝率・トロフィー・ガチバトル成績・バトル履歴を即確認。戦績の見方や直近7・30・60日のキャラ・モード別勝率分析、クラブ検索、自動同期に対応。",
  },
  tier: {
    title: "【ブロスタ】最強キャラランキング・ティア表｜現環境勝率比較",
    description: "ブロスタの最強キャラランキング・最新ティア表（Tier表）を公式APIの対戦データで毎日更新。全体・ガチバトル（エリート以上）の勝率・使用率、レア度別・モード別の最強キャラと対策相性を確認できます。",
  },
  companion: {
    title: "ブロスタ ガチバトル ピックツール｜無料BAN・ピック提案サイト",
    description: "登録不要・無料のブロスタ ガチバトルBAN・ピック提案ツール。マップ・BAN・味方と敵のピックを選ぶだけで、最新の対戦データからおすすめキャラ、カウンター候補、味方シナジー、勝率予測を自動計算します。",
  },
  brawlers: {
    title: "ブロスタキャラ一覧｜全キャラのTier・勝率・ランキング比較",
    description: "ブロスタの全キャラクターを名前・レア度で絞り込み、勝率・使用率・Tierランキングで比較。キャラ別の評価、得意なモード・おすすめマップ、対策・カウンター相性を対戦データから確認できます。",
  },
} as const;

export const searchCopyEn = {
  home: {
    title: "Brawl Stars Stats, Live Tier List & Ranked Draft Tool",
    description: "Free Brawl Stars analytics & strategy hub—no sign-up required. Search player stats, win rates, and battle logs by name or tag. Explore daily-updated meta tier lists, best Brawlers by mode and map, and Ranked ban/pick recommendations.",
  },
  player: {
    title: "Brawl Stars Player Stats & Win Rate Tracker | Search by Name or Tag",
    description: "Free Brawl Stars profile tracker. Look up any player by name or tag to check trophies, Ranked standing, battle logs, and 7/30/60-day win rates by Brawler, mode, and map—plus club search and auto-sync.",
  },
  tier: {
    title: "Brawl Stars Tier List & Best Brawlers Meta Rankings (Daily Live Data)",
    description: "Daily-updated Brawl Stars tier list built from official API match data. Compare All Matches and Ranked (Mythic+) win rates, use rates, rarity filters, mode rankings, and counter matchups.",
  },
  companion: {
    title: "Brawl Stars Ranked Draft Companion | Free Ban & Pick Helper",
    description: "Free Brawl Stars Ranked ban & pick helper. Select the map, bans, and ally or enemy picks to get real-time Brawler recommendations, counters, team synergies, and win-rate projections from live match data.",
  },
  brawlers: {
    title: "All Brawl Stars Brawlers | Live Tier Rankings, Win Rates & Matchups",
    description: "Filter every Brawler by name or rarity to compare live win rates, use rates, and tier rankings. Dive into each Brawler's best modes, top maps, counters, and synergies backed by real match data.",
  },
} as const;

export function getSearchCopy(locale: Locale = "ja") {
  return locale === "en" ? searchCopyEn : searchCopy;
}

export function brawlerSearchCopy(name: string, locale: Locale = "ja") {
  if (locale === "en") {
    return {
      title: `${name} Brawl Stars Guide: Tier, Win Rate, Counters & Best Maps`,
      description: `Check ${name}'s live tier ranking, win rate, use rate, best modes and maps, hardest counters, and top teammate synergies—backed by official Brawl Stars match data for All Matches and Ranked.`,
    };
  }
  return {
    title: `ブロスタ ${name}の評価・勝率・対策・おすすめマップ`,
    description: `${name}の強さ・Tier評価を対戦データで確認。勝率・使用率、得意なモード・おすすめマップ、対策・カウンターとなる苦手な敵キャラ、相性のよい味方を集計件数とともに比較できます。全体・ガチバトル別のキャラ選びに。`,
  };
}

export function pageMetadata(title: string, description: string, path: string, locale: Locale = "ja"): Metadata {
  const brand = siteBrandName(locale);
  const socialTitle = `${title} | ${brand}`;
  return {
    title,
    description,
    alternates: { canonical: path, ...(/^\/(brawlers|modes|maps)(\/|$)/.test(path) ? { types: { "application/json": `/data${path}${/^\/(brawlers|modes|maps)$/.test(path) ? "/index" : ""}.json` } } : {}) },
    openGraph: {
      type: "website",
      locale: locale === "en" ? "en_US" : "ja_JP",
      siteName: brand,
      title: socialTitle,
      description,
      url: path,
      images: [{ url: "/icon-512.png", width: 512, height: 512, alt: brand }],
    },
    twitter: { card: "summary", title: socialTitle, description, images: ["/icon-512.png"] },
  };
}
