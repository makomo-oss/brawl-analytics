import type { Locale } from "./i18n"

export type SearchTarget = "player" | "club"

export type SuggestionSearchState = "idle" | "searching" | "results" | "empty"

export interface SearchNoMatchGuidance {
  title: string
  reason: string
  tagInstruction: string
  howToFindTag: string
  afterFirstSearch?: string
  switchButtonLabel: string
  footerHint: string
}

/**
 * Determine whether the current input should trigger name-based suggestion search.
 * Inputs that are empty or start with '#' are tag lookups and do not query name suggestions.
 */
export function shouldQueryNameSuggestions(rawInput: string): boolean {
  const trimmed = (rawInput || "").trim()
  return trimmed.length > 0 && !trimmed.startsWith("#")
}

/**
 * Determine whether the suggestion dropdown should stay open for the given state.
 * Keeping it open on "empty" lets users see why their name did not match and how to search by tag.
 */
export function shouldShowSuggestionPanel(
  showSuggestions: boolean,
  state: SuggestionSearchState,
  suggestionCount: number,
  rawInput: string,
): boolean {
  if (!showSuggestions || !shouldQueryNameSuggestions(rawInput)) {
    return false
  }
  if (state === "searching" || state === "empty") {
    return true
  }
  return state === "results" && suggestionCount > 0
}

/**
 * Build consistent localized guidance copy when name search returns no matches.
 */
export function getSearchNoMatchGuidance(target: SearchTarget, query: string, locale: Locale = "ja"): SearchNoMatchGuidance {
  const cleanQuery = query.trim()
  if (locale === "en") {
    if (target === "club") {
      return {
        title: cleanQuery
          ? `No club found matching "${cleanQuery}"`
          : "No matching club found",
        reason: "Clubs that have not been indexed in BRAWL LAB yet won't appear in name suggestions.",
        tagInstruction: "Enter the club tag starting with # (letters and numbers) to look it up directly.",
        howToFindTag: "Open the Club screen in Brawl Stars to find the alphanumeric tag starting with # right next to the club name.",
        switchButtonLabel: "Search by # Club Tag",
        footerHint: "Can't find your club? Try searching with its # club tag directly.",
      }
    }

    return {
      title: cleanQuery
        ? `No player found matching "${cleanQuery}"`
        : "No matching player found",
      reason: "Due to how Brawl Stars works, players who haven't been indexed in BRAWL LAB yet won't show up in name search.",
      tagInstruction: "For your first lookup, enter your player tag starting with # (letters and numbers).",
      howToFindTag: "Tap your profile icon in the top-left of the Brawl Stars home screen—your # player tag is displayed right below your avatar.",
      afterFirstSearch: "Once you search by player tag once, your profile is saved and searchable by name next time.",
      switchButtonLabel: "Search by # Player Tag",
      footerHint: "Don't see your account? Enter your # player tag for your first lookup.",
    }
  }

  if (target === "club") {
    return {
      title: cleanQuery
        ? `「${cleanQuery}」に一致するクラブが見つかりませんでした`
        : "一致するクラブが見つかりませんでした",
      reason: "仕様上、ブロラボにまだ記録されていないクラブは名前検索の候補に表示されません。",
      tagInstruction: "# から始まるクラブタグ（英数字）を入力して検索してください。",
      howToFindTag: "ブロスタのゲーム内でクラブ画面を開くと、クラブ名の近くに「#」から始まる英数字のタグが表示されています。",
      switchButtonLabel: "# を入力してクラブタグで検索",
      footerHint: "目的のクラブが出ない場合は、# から始まるクラブタグ（英数字）で検索してください。",
    }
  }

  return {
    title: cleanQuery
      ? `「${cleanQuery}」に一致するプレイヤーが見つかりませんでした`
      : "一致するプレイヤーが見つかりませんでした",
    reason: "ブロスタの仕様上、ブロラボにまだ記録されていないアカウントは名前検索では表示されません。",
    tagInstruction: "初回は # から始まるプレイヤータグ（英数字）を入力して検索してください。",
    howToFindTag: "ゲーム内のホーム画面左上からプロフィールを開くと、アイコンの下（名前の近く）に「#」から始まる英数字のタグが表示されています。",
    afterFirstSearch: "一度プレイヤータグで検索するとデータベースに記録され、次回からは名前でも検索できるようになります。",
    switchButtonLabel: "# を入力してプレイヤータグで検索",
    footerHint: "自分のアカウントが出ない場合は、初回のみ # から始まるプレイヤータグ（英数字）で検索してください。",
  }
}
