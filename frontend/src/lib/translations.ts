import type { Locale } from "./i18n";
import mapNamesJa from "./map-names-ja.json";

export const modeEnglishNames: Record<string, string> = {
  "brawlBall": "Brawl Ball",
  "brawlBall5V5": "Brawl Ball 5v5",
  "gemGrab": "Gem Grab",
  "gemGrab5V5": "Gem Grab 5v5",
  "heist": "Heist",
  "bounty": "Bounty",
  "bounty5V5": "Bounty 5v5",
  "hotZone": "Hot Zone",
  "knockout": "Knockout",
  "knockout5V5": "Knockout 5v5",
  "wipeout": "Wipeout",
  "wipeout5V5": "Wipeout 5v5",
  "soloShowdown": "Solo Showdown",
  "duoShowdown": "Duo Showdown",
  "trioShowdown": "Trio Showdown",
  "trio_showdown": "Trio Showdown",
  "duels": "Duels",
  "basketBrawl": "Basket Brawl",
  "volleyBrawl": "Volley Brawl",
  "hunters": "Hunters",
  "paintBrawl": "Paint Brawl",
  "payload": "Payload",
  "siege": "Siege",
  "takedown": "Takedown",
  "lonestar": "Lone Star",
  "presentPlunder": "Present Plunder",
  "snowtelThieves": "Snowtel Thieves",
  "superCityRampage": "Super City Rampage",
  "bossFight": "Boss Fight",
  "roboRumble": "Robo Rumble",
  "bigGame": "Big Game",
  "pumpkinPlunder": "Pumpkin Plunder",
  "unknown": "Unknown",
  "airHockey": "Brawl Hockey",
  "brawlArena": "Brawl Arena",
  "bombHeist": "Bomb Heist",
  "deathmatch": "Wipeout",
  "deathmatch5v5": "Wipeout 5v5",
  "gunGame": "Drum Roll",
  "hunterSurvivor": "Hide & Seek",
  "killConfirmed": "Soul Collector",
  "loadedShowdown": "Mystery Showdown",
  "loadedDuoShowdown": "Loaded Duo Showdown",
  "megaShowdown": "Mega Showdown",
  "megaDuoShowdown": "Mega Duo Showdown",
  "treasureHunt": "Treasure Hunt"
};

export const modeTranslations: Record<string, string> = {
  "brawlBall": "ブロストライカー",
  "brawlBall5V5": "ブロストライカー (5v5)",
  "gemGrab": "エメラルドハント",
  "gemGrab5V5": "エメラルドハント (5v5)",
  "heist": "強奪",
  "bounty": "賞金稼ぎ",
  "bounty5V5": "賞金稼ぎ (5v5)",
  "hotZone": "ホットゾーン",
  "knockout": "ノックアウト",
  "knockout5V5": "ノックアウト (5v5)",
  "wipeout": "ワイプアウト",
  "wipeout5V5": "ワイプアウト (5v5)",
  "soloShowdown": "ソロ バトルロイヤル",
  "duoShowdown": "デュオ バトルロイヤル",
  "trioShowdown": "トリオ バトルロイヤル",
  "trio_showdown": "トリオ バトルロイヤル",
  "duels": "デュエル",
  "basketBrawl": "バスケブロ",
  "volleyBrawl": "バレーブロ",
  "hunters": "ハンター",
  "paintBrawl": "ペイントブロ",
  "payload": "ペイロード",
  "siege": "制圧",
  "takedown": "テイクダウン",
  "lonestar": "ローンスター",
  "presentPlunder": "プレゼント泥棒",
  "snowtelThieves": "スノーテル泥棒",
  "superCityRampage": "スーパーシティ乱闘",
  "bossFight": "ボスファイト",
  "roboRumble": "ロボットファクトリー",
  "bigGame": "ビッグゲーム",
  "pumpkinPlunder": "パンプキン泥棒",
  "unknown": "不明",
  "airHockey": "エアーホッケー",
  "brawlArena": "ブロウルアリーナ",
  "bombHeist": "爆弾金庫荒らし",
  "deathmatch": "殲滅",
  "deathmatch5v5": "殲滅 (5v5)",
  "gunGame": "ドラムロール",
  "hunterSurvivor": "かくれんぼ",
  "killConfirmed": "ソウルコレクター",
  "loadedShowdown": "ミステリーロイヤル",
  "loadedDuoShowdown": "全力武装デュオ バトルロイヤル",
  "megaShowdown": "メガ バトルロイヤル",
  "megaDuoShowdown": "メガデュオ バトルロイヤル",
  "treasureHunt": "トレジャーハント"
};

export function translateMode(modeName: string, locale: Locale = "ja"): string {
  if (!modeName || typeof modeName !== "string") return locale === "en" ? "Unknown" : "不明";
  const table = locale === "en" ? modeEnglishNames : modeTranslations;
  if (Object.hasOwn(table, modeName)) return table[modeName];
  
  // キャメルケース化/スネークケース正規化マッピング
  const cleanKey = modeName.replace(/[\s_\-]/g, "").toLowerCase();
  for (const [k, v] of Object.entries(table)) {
    if (k.replace(/[\s_\-]/g, "").toLowerCase() === cleanKey) return v;
  }
  
  return modeName;
}

// マップ名の日本語訳。map-names-ja.json はゲーム内の日本語表記（ゲームの言語ファイル由来）を
// 英語名→日本語名で並べたもの。2026年11月の新マップは Supercell 公式ブログの日本語表記に合わせている。
// 下の追加分は、ゲームの言語ファイルにない古いマップ名や表記ゆれ。
export const mapTranslations: Record<string, string> = {
  ...(mapNamesJa as Record<string, string>),
  "Deathcap Cave": "毒キノコの罠",
  "Ice Fort": "氷の砦",
  "Super Stadium": "スーパースタジアム",
  "Snaking Sockets": "スネーキングソケット",
  "Deadeye Derby": "デッドアイダービー",
  "Overgrown Oasis": "緑のオアシス",
  "Crimson Water": "悪の水",
  "Flaring Phoenix (Knockout)": "燃える不死鳥",
  "Mined Out": "地雷原",
  "Patchwork Peril": "パッチワークの危機",
  "Quadrant Clash": "四分割バトル",
  "Roundabout Rumble": "ラウンドアバウト乱闘",
  "unknown": "不明"
};

// API とゲームで記号やアクセントの付け方が違う名前（"Arene En Folie" / "Arène en folie" など）をそろえる
function normalizeMapKey(name: string): string {
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

const lowerCaseMapTranslations: Record<string, string> = {};
const normalizedMapTranslations: Record<string, string> = {};

for (const [key, value] of Object.entries(mapTranslations)) {
  lowerCaseMapTranslations[key.toLowerCase()] = value;
  const normKey = normalizeMapKey(key);
  if (normKey && !Object.hasOwn(normalizedMapTranslations, normKey)) normalizedMapTranslations[normKey] = value;
}

export function translateMap(mapName: string, locale: Locale = "ja"): string {
  if (!mapName || typeof mapName !== "string") return "";
  
  // gachi_ 接頭辞のストリップ
  let cleanName = mapName.trim();
  if (cleanName.startsWith("gachi_")) {
    cleanName = cleanName.substring(6).trim();
  }

  if (locale === "en") {
    if (cleanName.toLowerCase() === "unknown") return "Unknown";
    return cleanName;
  }
  
  // 完全一致
  if (Object.hasOwn(mapTranslations, cleanName)) return mapTranslations[cleanName];
  
  // 小文字一致
  const lowerName = cleanName.toLowerCase();
  if (Object.hasOwn(lowerCaseMapTranslations, lowerName)) return lowerCaseMapTranslations[lowerName];
  
  // 記号・スペース除去正規化一致
  const normKey = normalizeMapKey(cleanName);
  if (normKey && Object.hasOwn(normalizedMapTranslations, normKey)) return normalizedMapTranslations[normKey];
  
  return cleanName;
}

const MODE_ICON_MAP: Record<string, string> = {
  "gemgrab": "48000000",
  "heist": "48000002",
  "bounty": "48000003",
  "brawlball": "48000005",
  "soloshowdown": "48000006",
  "duoshowdown": "48000009",
  "trioshowdown": "48000038",
  "hotzone": "48000017",
  "knockout": "48000020",
  "basketbrawl": "48000022",
  "volleybrawl": "48000023",
  "duels": "48000024",
  "wipeout": "48000025",
  "payload": "48000026",
  "hunters": "48000028",
  "wipeout5v5": "48000031",
  "brawlball5v5": "48000032",
  "gemgrab5v5": "48000033",
  "knockout5v5": "48000035",
  "paintbrawl": "48000037",
  "drumroll": "48000039",
  "bombheist": "48000070",
  "deathmatch": "48000025",
  "deathmatch5v5": "48000031",
  "gungame": "48000039",
  "huntersurvivor": "48000083",
  "killconfirmed": "48000040",
  "loadedshowdown": "48000072",
  "loadedduoshowdown": "48000078",
  "megashowdown": "48000006",
  "megaduoshowdown": "48000009",
  "treasurehunt": "48000056"
};

export function getModeIconUrl(mode: string, fallback = true) {
  if (!mode || typeof mode !== "string") return ""
  const normalizedMode = mode.replace(/[\s\-_]/g, '').toLowerCase()
  
  let iconId = Object.hasOwn(MODE_ICON_MAP, normalizedMode) ? MODE_ICON_MAP[normalizedMode] : undefined
  if (!iconId && !fallback) return ""
  if (!iconId) {
    if (normalizedMode.includes("showdown")) {
      iconId = "48000038" // Trio/Showdown fallback
    } else {
      iconId = "48000000" // General fallback
    }
  }
  
  return `https://cdn.brawlify.com/game-modes/regular/${iconId}.png`
}
