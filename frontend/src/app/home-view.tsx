"use client";

import { useBrawlerCatalog } from "@/lib/use-brawler-catalog"
import { useState, useEffect, useRef } from "react";
import Link from "@/components/document-link";
import { useRouter } from "next/navigation";
import { Search, ArrowRight, TrendingUp, TrendingDown, Clock, User, Flame, Users, AlertCircle, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getBrawlerInfo, getRankImage } from "@/lib/brawlers";
import { API_URL } from "@/lib/config";
import { ArenaHeroStage, ArenaToolCards } from "@/components/arena-home-panels";
import type { TierListData } from "@/lib/tier-data";
import { brawlerPath } from "@/lib/brawler-paths";
import { BrawlerDirectoryLink } from "@/components/brawler-directory-link";
import { BrawlerPreviewLink } from "@/components/brawler-preview-link";

import { characterDetailUrl, initialMatchup, type InitialMatchups } from "@/lib/matchup-preview";
import { fetchPublicStats, getCachedPublicStats } from "@/lib/public-stats-cache";
import { tierSummary } from "@/lib/page-insights";
import { DataSummary } from "@/components/data-summary";
import { isValidBrawlTagFormat, normalizeBrawlTag } from "@/lib/brawl-tag";
import { shouldQueryNameSuggestions, shouldShowSuggestionPanel, type SuggestionSearchState } from "@/lib/player-search";
import { SearchNoMatchNotice, SearchTagHintFooter, SuggestionEmptyGuidance } from "@/components/player-search-guidance";
import { getGuides } from "@/lib/guides";
import { useLocale } from "@/lib/locale-context";
import { localizePath } from "@/lib/i18n";

interface RecentSearch {
  tag: string;
  name?: string;
}

export default function CockpitHomePage({ initialTierData, initialMatchups }: { initialTierData: TierListData; initialMatchups: InitialMatchups }) {
  useBrawlerCatalog()
  const locale = useLocale();
  const isEn = locale === "en";
  const numberLocale = isEn ? "en-US" : "ja-JP";
  const guides = getGuides(locale);
  const router = useRouter();
  const [searchInput, setSearchInput] = useState("");
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  // Server payload only, so the hydrated text matches the HTML.
  const homeSummary = tierSummary(initialTierData, "gachi", undefined, undefined, locale);
  const [tierData, setTierData] = useState<any>(initialTierData);
  const [loadingTier, setLoadingTier] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [noMatchQuery, setNoMatchQuery] = useState<string | null>(null);

  // 複数候補モーダル用ステート
  const [candidates, setCandidates] = useState<any[]>([]);
  const [candidateModalOpen, setCandidateModalOpen] = useState(false);

  // キャラ対面詳細モーダル用ステート
  const [selectedChar, setSelectedChar] = useState<any>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);

  // サジェスト用
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [suggestionState, setSuggestionState] = useState<SuggestionSearchState>("idle");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // クライアントサイド・インメモリキャッシュ (0ms即時表示用)
  const metaCacheRef = useRef<any>(initialTierData);
  const detailRequestRef = useRef(0);

  // 1. 最近の検索履歴を localStorage から読み込み
  useEffect(() => {
    try {
      const saved = localStorage.getItem("burolabo_recent_searches");
      if (saved) {
        setRecentSearches(JSON.parse(saved).slice(0, 4));
      }
    } catch {
      // ignore
    }
  }, []);

  // 2. 初期HTMLの環境速報を表示したまま、最新データを取得
  useEffect(() => {
    const fetchTopMeta = async () => {
      try {
        const data = await fetchPublicStats(`${API_URL}/meta/tier-list?type=gachi&rank_tier=all`);
        if (data) {
          metaCacheRef.current = data;
          setTierData(data);
        }
      } catch (err) {
        console.error("Failed to load meta highlights", err);
      } finally {
        setLoadingTier(false);
      }
    };
    fetchTopMeta();
  }, []);

  // 3. サジェスト検索のデバウンス処理
  useEffect(() => {
    const trimmed = (searchInput || "").trim();
    if (!shouldQueryNameSuggestions(trimmed)) {
      setSuggestions([]);
      setSuggestionState("idle");
      setShowSuggestions(false);
      return;
    }

    setSuggestionState("searching");
    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/player/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal
        });
        if (res.ok) {
          const result = await res.json();
          if (Array.isArray(result) && result.length > 0) {
            setSuggestions(result);
            setSuggestionState("results");
            setShowSuggestions(true);
          } else {
            setSuggestions([]);
            setSuggestionState("empty");
            setShowSuggestions(true);
          }
        } else {
          setSuggestions([]);
          setSuggestionState("idle");
          setShowSuggestions(false);
        }
      } catch (err: any) {
        if (err.name !== "AbortError") {
          setSuggestions([]);
          setSuggestionState("idle");
          setShowSuggestions(false);
        }
      }
    }, 120);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [searchInput]);

  const focusTagSearchInput = () => {
    setSearchInput("#");
    setSearchError(null);
    setNoMatchQuery(null);
    setSuggestions([]);
    setSuggestionState("idle");
    setShowSuggestions(false);
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  // 外部クリックでサジェストを閉じる
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // プレイヤー検索の実行
  const handleSearch = async (overrideTag?: string, overrideName?: string) => {
    setShowSuggestions(false);
    setSearchError(null);
    setNoMatchQuery(null);

    // 1. タグまたは候補が直接指定された場合
    if (overrideTag) {
      const normalized = normalizeBrawlTag(overrideTag);
      if (!normalized) return;
      const cleanTag = `#${normalized}`;

      try {
        const updated = [
          { tag: cleanTag, name: overrideName || cleanTag },
          ...recentSearches.filter(s => s.tag.toUpperCase() !== cleanTag.toUpperCase())
        ].slice(0, 4);
        setRecentSearches(updated);
        localStorage.setItem("burolabo_recent_searches", JSON.stringify(updated));
      } catch {
        // ignore
      }

      setCandidateModalOpen(false);
      router.push(localizePath(`/player?tag=${encodeURIComponent(normalized)}`, locale));
      return;
    }

    const raw = searchInput.trim();
    if (!raw) return;

    // 2. 入力が '#' から始まる場合は直接タグ検索（形式検証付き）
    if (raw.startsWith("#")) {
      const normalized = normalizeBrawlTag(raw);
      if (!normalized || !isValidBrawlTagFormat(normalized)) {
        setSearchError(
          isEn
            ? "Please enter a valid player tag (# followed by 3–15 letters or numbers)."
            : "有効なプレイヤータグ（#の後に3〜15文字の英数字）を入力してください。",
        );
        return;
      }
      const cleanTag = `#${normalized}`;
      try {
        const updated = [
          { tag: cleanTag, name: cleanTag },
          ...recentSearches.filter(s => s.tag.toUpperCase() !== cleanTag.toUpperCase())
        ].slice(0, 4);
        setRecentSearches(updated);
        localStorage.setItem("burolabo_recent_searches", JSON.stringify(updated));
      } catch {}
      router.push(localizePath(`/player?tag=${encodeURIComponent(normalized)}`, locale));
      return;
    }

    // 3. 名前またはタグ文字列の検索API問い合わせ
    setIsSearching(true);
    try {
      const res = await fetch(`${API_URL}/player/search?q=${encodeURIComponent(raw)}`);
      if (!res.ok) {
        setSearchError(
          isEn
            ? "Search failed. Please try again later or enter a player tag starting with #."
            : "検索に失敗しました。時間をおいて再試行するか、#から始まるプレイヤータグを入力してください。",
        );
        return;
      }
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0) {
        if (list.length === 1) {
          const p = list[0];
          const pTag = p.player_tag || p.tag || raw;
          handleSearch(pTag, p.name);
          return;
        } else {
          setCandidates(list);
          setCandidateModalOpen(true);
          setIsSearching(false);
          return;
        }
      }

      if (isValidBrawlTagFormat(raw)) {
        handleSearch(raw, `#${normalizeBrawlTag(raw)}`);
        return;
      }

      setNoMatchQuery(raw);
    } catch (err) {
      console.error("Search error", err);
      setSearchError(isEn ? "An error occurred while searching." : "検索中にエラーが発生しました。");
    } finally {
      setIsSearching(false);
    }
  };

  // キャラクタークリック時（対面詳細モーダル・キャッシュ優先）
  const handleCharClick = async (charName: string, tier: string) => {
    const baseInfo = tierData?.characters?.[charName] || {
      score: 50.0,
      win_rate: 50.0,
      use_rate: 0.0,
      total_matches: 0
    };

    const requestId = ++detailRequestRef.current;
    const url = characterDetailUrl(API_URL, charName);
    const preview = getCachedPublicStats(url) || initialMatchup(initialMatchups, charName, "gachi");

    setSelectedChar({
      id: charName,
      tier,
      ...baseInfo,
      kamo: [],
      tenteki: [],
      ...preview
    });
    setSheetOpen(true);
    setModalLoading(!preview);

    try {
      const detail = await fetchPublicStats(url);
      if (requestId === detailRequestRef.current) {
        setSelectedChar({ id: charName, ...baseInfo, ...detail, tier });
      }
    } catch (err) {
      console.error("Failed to load character detail", err);
    } finally {
      if (requestId === detailRequestRef.current) setModalLoading(false);
    }
  };

  // トップメタキャラの抽出 (S+ および S)
  const topMetaChars: { id: string; tier: string; score: number; win_rate: number }[] = [];
  if (tierData?.tiers) {
    const spList = tierData.tiers["S+"] || [];
    const sList = tierData.tiers["S"] || [];

    spList.forEach((id: string) => {
      const c = tierData.characters?.[id];
      topMetaChars.push({ id, tier: "S+", score: c?.score || 0, win_rate: c?.win_rate || 50 });
    });
    sList.forEach((id: string) => {
      const c = tierData.characters?.[id];
      topMetaChars.push({ id, tier: "S", score: c?.score || 0, win_rate: c?.win_rate || 50 });
    });
  }

  return (
    <div className="arena-home">

      {/* ========================================================================= */}
      {/* ① 最優先: プレイヤー検索 (ファーストビューの主役) */}
      {/* ========================================================================= */}
      <section className="arena-home-hero">
        <div className="arena-hero-copy">
        <p className="arena-home-kicker">
          <span aria-hidden="true">✦</span>{" "}
          {isEn ? "BRAWL LAB / BRAWL STARS META ANALYTICS" : "ブロラボ / ブロスタ攻略・分析ツール"}
        </p>
        <h1 className="arena-home-title">
          {isEn ? (
            <>Find your<br /><span>win condition.</span></>
          ) : (
            <>勝ち筋、<br /><span>見つけた。</span></>
          )}
        </h1>
        <p className="arena-home-description">
          {isEn ? (
            <>Back your instincts with real match data.<br />Free player stats, live meta tier lists, and Ranked ban/pick draft tools.</>
          ) : (
            <>ひらめきに、データをプラス。<br />プレイヤー戦績検索・環境Tier表・BAN/Pick支援を無料で。</>
          )}
        </p>

        {/* 検索入力ボックス (大きく押しやすい主役UI) */}
        <div ref={searchContainerRef} className="arena-search-region">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch();
            }}
            className="arena-search-form"
          >
            <div className="arena-search-icon" aria-hidden="true">
              {isSearching ? <Loader2 className="w-5 h-5 animate-spin text-primary" /> : <Search className="w-5 h-5" />}
            </div>
            <Input
              ref={searchInputRef}
              type="text"
              placeholder={isEn ? "Player Tag (#...) or Name" : "プレイヤータグ (#...) または名前"}
              aria-label={isEn ? "Player tag or name" : "プレイヤータグまたは名前"}
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setSearchError(null);
                setNoMatchQuery(null);
                if (shouldQueryNameSuggestions(e.target.value)) setShowSuggestions(true);
              }}
              onFocus={() => {
                if (shouldQueryNameSuggestions(searchInput) && (suggestions.length > 0 || suggestionState === "empty")) {
                  setShowSuggestions(true);
                }
              }}
              className="arena-search-input"
            />
            <Button
              type="submit"
              disabled={isSearching}
              className="arena-search-button"
            >
              {isSearching ? (isEn ? "Searching..." : "検索中...") : (isEn ? "Analyze" : "分析する")}
            </Button>
          </form>

          {/* エラーアラート */}
          {searchError && (
            <div role="alert" className="arena-search-error flex items-center gap-2 mt-2.5 px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs text-left animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{searchError}</span>
            </div>
          )}

          {/* 名前検索ヒットなし時のタグ検索案内 */}
          {noMatchQuery && !searchError && (
            <SearchNoMatchNotice
              target="player"
              query={noMatchQuery}
              onSwitchToTag={focusTagSearchInput}
              compact
            />
          )}

          {/* サジェストドロップダウン */}
          {shouldShowSuggestionPanel(showSuggestions, suggestionState, suggestions.length, searchInput) && (
            <div className="arena-search-suggestions absolute top-full left-0 right-0 mt-2 bg-zinc-900/95 border border-zinc-700/80 rounded-xl shadow-2xl backdrop-blur-md overflow-hidden z-50 text-left">
              {suggestionState === "searching" ? (
                <div className="p-3 text-xs sm:text-sm text-zinc-400 text-center animate-pulse">
                  {isEn ? "Searching..." : "検索中..."}
                </div>
              ) : suggestionState === "empty" ? (
                <SuggestionEmptyGuidance
                  target="player"
                  query={searchInput}
                  onSwitchToTag={focusTagSearchInput}
                />
              ) : (
                <>
                  <div className="p-2 border-b border-zinc-800 text-[11px] font-medium text-zinc-400 flex items-center justify-between">
                    <span>{isEn ? "Matches (click to analyze)" : "検索候補（クリックで即時分析）"}</span>
                    <span className="text-[10px] text-zinc-500">{isEn ? `${suggestions.length} found` : `${suggestions.length}件`}</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-zinc-800/60">
                    {suggestions.map((p: any) => {
                      const pTag = p.player_tag || p.tag;
                      const rank = p.highest_ranked_rank > 0 ? getRankImage(p.highest_ranked_rank, locale) : null;
                      return (
                        <button
                          key={pTag}
                          type="button"
                          onClick={() => handleSearch(pTag, p.name)}
                          className="arena-search-suggestion w-full px-3 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-3 hover:bg-zinc-800/70 transition-colors text-left group"
                        >
                          <div className="flex items-center gap-2.5">
                            <Avatar className="w-9 h-9 border border-zinc-700 shrink-0">
                              <AvatarImage src={`https://cdn.brawlify.com/profile-icons/regular/${p.icon_id || 28000000}.png`} />
                              <AvatarFallback>{p.name?.[0]}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-zinc-100 group-hover:text-primary transition-colors truncate">{p.name}</div>
                              <div className="text-[11px] text-zinc-400 font-mono">#{pTag.replace(/^#/, "")}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            {rank && (
                              <div className="flex items-center gap-1 bg-zinc-800/80 px-2 py-0.5 rounded-full border border-zinc-700/60" title={isEn ? `Highest Rank: ${rank.name} ${rank.tier}` : `最高ランク: ${rank.name} ${rank.tier}`}>
                                <img src={rank.url} alt={rank.name} className="w-5 h-5 object-contain" />
                                <span className="text-[11px] font-bold text-zinc-300">{rank.tier}</span>
                              </div>
                            )}
                            <div className="text-right text-xs">
                              <div className="font-bold text-amber-400">🏆 {p.trophies?.toLocaleString(numberLocale)}</div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <SearchTagHintFooter target="player" />
                </>
              )}
            </div>
          )}
        </div>

        {/* 最近検索した履歴チップ */}
        {recentSearches.length > 0 && (
          <div className="arena-recent-searches">
            <span className="flex items-center gap-1 text-zinc-500 font-medium">
              <Clock className="w-3.5 h-3.5" /> {isEn ? "Recent:" : "履歴:"}
            </span>
            {recentSearches.map((item) => {
              const normalizeTag = (v: string) => v.trim().replace(/^#+/, "").toUpperCase();
              const hasDistinctName = Boolean(item.name && normalizeTag(item.name) !== normalizeTag(item.tag));
              return (
                <button
                  key={item.tag}
                  type="button"
                  onClick={() => handleSearch(item.tag, item.name)}
                  className="arena-history-chip inline-flex items-center gap-1 px-2.5 py-2 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700/50 transition-colors"
                >
                  <span className="font-medium">{hasDistinctName ? item.name : item.tag}</span>
                  {hasDistinctName && <span className="text-[10px] text-zinc-500 font-mono">{item.tag}</span>}
                </button>
              );
            })}
          </div>
        )}
        </div>
        <ArenaHeroStage />
      </section>

      <ArenaToolCards />
      <nav aria-label={isEn ? "Mode and map rankings" : "モード・マップのランキング"} className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <Link href="/modes" className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:text-primary">{isEn ? "Rankings by Mode" : "モード別ランキング"}</Link>
        <Link href="/maps" className="inline-flex items-center min-h-10 sm:min-h-0 py-1 hover:text-primary">{isEn ? "Rankings by Map" : "マップ別ランキング"}</Link>
      </nav>

      {/* ========================================================================= */}
      {/* プレイヤー名検索 複数候補選択モーダル (Sheet/Modal) */}
      {/* ========================================================================= */}
      <Sheet open={candidateModalOpen} onOpenChange={setCandidateModalOpen}>
        <SheetContent side="bottom" className="sm:max-w-lg mx-auto rounded-t-3xl max-h-[85dvh] p-0 flex flex-col bg-zinc-950 border-zinc-800">
          <SheetHeader className="p-4 pr-12 sm:p-6 sm:pr-12 pb-3 border-b border-zinc-800 text-left">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              <SheetTitle className="text-lg font-bold text-white">
                {isEn ? `Select a Player (${candidates.length} matches)` : `プレイヤーの選択（${candidates.length}件の候補）`}
              </SheetTitle>
            </div>
            <SheetDescription className="text-xs text-zinc-400">
              {isEn
                ? `Multiple players matched "${searchInput}". Choose the account you want to inspect.`
                : `「${searchInput}」に一致するプレイヤーが見つかりました。該当するプレイヤーを選択してください。`}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4 pb-safe space-y-2 divide-y divide-zinc-800/50">
            {candidates.map((p: any) => {
              const pTag = p.player_tag || p.tag;
              const rank = p.highest_ranked_rank > 0 ? getRankImage(p.highest_ranked_rank, locale) : null;
              return (
                <button
                  key={pTag}
                  type="button"
                  onClick={() => handleSearch(pTag, p.name)}
                  className="w-full pt-2 first:pt-0 p-3 flex items-center justify-between gap-2 sm:gap-3 rounded-2xl hover:bg-zinc-900/90 border border-transparent hover:border-zinc-700 transition-all text-left group"
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <Avatar className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border border-zinc-700 shadow-md shrink-0">
                      <AvatarImage src={`https://cdn.brawlify.com/profile-icons/regular/${p.icon_id || 28000000}.png`} />
                      <AvatarFallback>{p.name?.[0]}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="font-bold text-base text-zinc-100 group-hover:text-primary transition-colors truncate">
                        {p.name}
                      </div>
                      <div className="text-xs text-zinc-400 font-mono">
                        #{pTag.replace(/^#/, "")}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    {rank && (
                      <div className="flex items-center gap-1.5 bg-zinc-800/80 px-2.5 py-1 rounded-xl border border-zinc-700/60" title={isEn ? `Highest Rank: ${rank.name} ${rank.tier}` : `最高ランク: ${rank.name} ${rank.tier}`}>
                        <img src={rank.url} alt={rank.name} className="w-6 h-6 object-contain" />
                        <span className="text-xs font-bold text-zinc-200">{rank.tier}</span>
                      </div>
                    )}
                    <div className="text-right">
                      <div className="font-extrabold text-sm text-amber-400">
                        🏆 {p.trophies?.toLocaleString(numberLocale)}
                      </div>
                      {p.highest_trophies > 0 && (
                        <div className="text-[11px] text-zinc-500">
                          {isEn ? `Best ${p.highest_trophies?.toLocaleString(numberLocale)}` : `最高 ${p.highest_trophies?.toLocaleString(numberLocale)}`}
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <SearchTagHintFooter target="player" />
        </SheetContent>
      </Sheet>

      {/* ========================================================================= */}
      {/* ② 優先度: 今日の環境速報 (S+ / S Tier) */}
      {/* ========================================================================= */}
      <section className="arena-home-meta" aria-labelledby="arena-meta-title">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <Flame className="w-5 h-5 text-rose-500 shrink-0" />
            <h2 id="arena-meta-title" className="arena-section-title">
              {isEn ? "Today's Ranked Meta Snapshot (Tier S+ / S)" : "今日のガチバトル環境速報 (Tier S+ / S)"}
            </h2>
          </div>
          <Link
            href="/tier"
            className="text-xs font-semibold text-primary hover:text-primary/80 inline-flex items-center gap-1 min-h-11 transition-colors py-2 shrink-0"
          >
            {isEn ? "View Full Tier List" : "最強キャラ・Tier表を見る"} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loadingTier ? (
          <div className="arena-meta-grid">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-28 rounded-2xl bg-zinc-900/60 border border-zinc-800 animate-pulse" />
            ))}
          </div>
        ) : topMetaChars.length > 0 ? (
          <div className="arena-meta-grid">
            {topMetaChars.slice(0, 12).map((char) => {
              const info = getBrawlerInfo(char.id, locale);
              const isSp = char.tier === "S+";
              return (
                <BrawlerPreviewLink name={info.name}
                  key={char.id}
                  href={tierData?.characters?.[char.id]?.total_matches > 0 ? brawlerPath(char.id) : undefined}
                  onPreview={() => { void handleCharClick(char.id, char.tier) }}
                  onIntent={() => { if (!initialMatchup(initialMatchups, char.id, "gachi")) void fetchPublicStats(characterDetailUrl(API_URL, char.id)).catch(() => {}); }}
                  className={`arena-meta-card${isSp ? " is-top-tier" : ""}`}
                >
                  <div className="arena-meta-card-label">
                    <span>THE META LINEUP</span>
                    <Badge className="arena-meta-tier">
                      {char.tier}
                    </Badge>
                  </div>

                  <div className="arena-meta-portrait relative flex items-center justify-center">
                    <User aria-hidden="true" className="w-8 h-8 text-primary/40" />
                    {info.imageUrl && (
                      <img loading="lazy" decoding="async"
                        src={info.imageUrl}
                        alt={info.name}
                        className="w-full h-full object-cover absolute inset-0 z-10"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                          e.currentTarget.onerror = null;
                        }}
                      />
                    )}
                  </div>

                  <div className="arena-meta-copy">
                    <div className="arena-meta-name">
                      {info.name}
                    </div>
                    <div className="arena-meta-win">
                      {isEn ? `Win Rate ${char.win_rate}%` : `勝率 ${char.win_rate}%`}
                    </div>
                  </div>
                </BrawlerPreviewLink>
              );
            })}
          </div>
        ) : (
          <div className="p-6 text-center text-sm text-zinc-500 bg-zinc-900/40 rounded-2xl border border-zinc-800">
            {isEn ? "Loading meta data..." : "環境データを読み込み中..."}
          </div>
        )}
        <DataSummary summary={homeSummary} className="text-xs sm:text-sm" />
      </section>

      {/* ========================================================================= */}
      {/* ③ 優先度: クイックアクセス (控えめな補助カード) */}
      {/* ========================================================================= */}
      <section className="arena-directory-callout" aria-labelledby="arena-directory-title">
        <span className="arena-directory-icon"><Users aria-hidden="true" /></span>
        <div>
          <p className="arena-section-eyebrow">FIND YOUR NEXT MAIN</p>
          <h2 id="arena-directory-title">{isEn ? "Find your next main." : "次の相棒を、見つけよう。"}</h2>
          <p>
            {isEn
              ? "Compare win rates, best maps, and head-to-head matchups across every brawler."
              : "キャラごとの勝率や対面相性をチェック。気になるキャラから、分析を深めよう。"}
          </p>
        </div>
        <BrawlerDirectoryLink className="arena-directory-action">
          {isEn ? "Browse All Brawlers" : "キャラ一覧を見る"}<ArrowRight aria-hidden="true" />
        </BrawlerDirectoryLink>
      </section>

      {/* ========================================================================= */}
      {/* ④ ブロスタ攻略ガイド（オリジナル解説記事セクション） */}
      {/* ========================================================================= */}
      <section className="space-y-4 pt-2" aria-labelledby="arena-guides-title">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="space-y-1 min-w-0">
            <h2 id="arena-guides-title" className="arena-section-title">
              {isEn ? "Brawl Stars Strategy & Data Guides" : "ブロスタ攻略ガイド・データ活用解説"}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {isEn
                ? "Learn Ranked ban/pick strategy, how to interpret win rates and confidence intervals, and mode-by-mode fundamentals."
                : "ガチバトルのBAN・ピック戦略から、勝率・信頼区間の読み方、モード別の立ち回りまでを解説しています。"}
            </p>
          </div>
          <Link
            href="/guides"
            className="text-xs font-semibold text-primary hover:text-primary/80 inline-flex items-center gap-1 min-h-11 transition-colors py-2 shrink-0"
          >
            {isEn ? "View All Guides" : "すべての攻略ガイドを見る"} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map((guide) => (
            <article
              key={guide.slug}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 flex flex-col justify-between gap-3 hover:border-primary/40 transition-colors"
            >
              <div className="space-y-2">
                <span className="inline-flex items-center rounded-full bg-primary/15 border border-primary/30 px-2 py-0.5 text-[11px] font-bold text-primary">
                  {guide.category}
                </span>
                <h3 className="text-sm font-extrabold leading-snug text-zinc-100">
                  <Link href={`/guides/${guide.slug}`} className="hover:text-primary hover:underline">
                    {guide.shortTitle}
                  </Link>
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground line-clamp-3">
                  {guide.description}
                </p>
              </div>
              <Link
                href={`/guides/${guide.slug}`}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline pt-1"
              >
                {isEn ? "Read guide" : "解説を読む"} <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* 既存のキャラクター対面詳細・データ取得を維持 */}
      {selectedChar && <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col bg-zinc-950 border-zinc-800">
          {selectedChar && (
            <>
              <SheetHeader className="p-4 pr-12 sm:p-6 sm:pr-12 pb-4 border-b border-zinc-800 flex flex-row items-center gap-3 sm:gap-4">
                <Avatar className="w-16 h-16 rounded-xl border-2 border-primary/40 shadow-md">
                  <AvatarImage src={getBrawlerInfo(selectedChar.id, locale).imageUrl} />
                  <AvatarFallback>{selectedChar.id}</AvatarFallback>
                </Avatar>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <SheetTitle className="text-xl font-black text-white">
                      {getBrawlerInfo(selectedChar.id, locale).name}
                    </SheetTitle>
                    <Badge className="bg-primary text-primary-foreground text-xs font-bold">
                      Tier {selectedChar.tier}
                    </Badge>
                  </div>
                  <SheetDescription className="text-xs text-zinc-400">
                    {isEn
                      ? `Meta Score: ${selectedChar.score} / ${selectedChar.total_matches?.toLocaleString(numberLocale)} matches`
                      : `環境スコア: ${selectedChar.score} / ${selectedChar.total_matches?.toLocaleString(numberLocale)}試合`}
                  </SheetDescription>
                  {tierData?.characters?.[selectedChar.id]?.total_matches > 0 && <a href={localizePath(brawlerPath(selectedChar.id), locale)} className="inline-flex items-center gap-1 min-h-9 py-1 text-xs text-primary hover:underline" onClick={event => {
                    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    ++detailRequestRef.current;
                    setSheetOpen(false);
                    setSelectedChar(null);
                  }}>
                    {isEn ? "View full brawler page" : "詳細ページを見る"}<ArrowRight className="w-3 h-3" />
                  </a>}
                </div>
              </SheetHeader>

              <ScrollArea className="flex-1 p-4 sm:p-6 pb-safe space-y-6">
                {/* 3指標カード */}
                <div className="grid grid-cols-3 gap-2 mb-6">
                  <div className="bg-zinc-900/60 p-2.5 sm:p-3 rounded-xl border border-zinc-800 text-center">
                    <div className="text-[10px] text-zinc-400">{isEn ? "Win Rate" : "総合勝率"}</div>
                    <div className={`text-sm sm:text-base font-black whitespace-nowrap tabular-nums ${
                      selectedChar.win_rate >= 55 ? "text-emerald-400" : selectedChar.win_rate >= 50 ? "text-cyan-400" : "text-amber-400"
                    }`}>
                      {selectedChar.win_rate}%
                    </div>
                  </div>
                  <div className="bg-zinc-900/60 p-2.5 sm:p-3 rounded-xl border border-zinc-800 text-center">
                    <div className="text-[10px] text-zinc-400">{isEn ? "Pick Rate" : "使用率"}</div>
                    <div className="text-sm sm:text-base font-black whitespace-nowrap tabular-nums text-primary">
                      {selectedChar.use_rate}%
                    </div>
                  </div>
                  <div className="bg-zinc-900/60 p-2.5 sm:p-3 rounded-xl border border-zinc-800 text-center">
                    <div className="text-[10px] text-zinc-400">{isEn ? "Matches" : "分析試合"}</div>
                    <div className="text-sm sm:text-base font-black whitespace-nowrap tabular-nums text-zinc-200">
                      {selectedChar.total_matches?.toLocaleString(numberLocale)}
                    </div>
                  </div>
                </div>

                {modalLoading ? (
                  <div className="space-y-3 py-6">
                    <div className="h-4 bg-zinc-800 rounded animate-pulse w-3/4" />
                    <div className="h-16 bg-zinc-900 rounded-xl animate-pulse" />
                    <div className="h-16 bg-zinc-900 rounded-xl animate-pulse" />
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* 有利対面 (カモ) */}
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 mb-2.5">
                        <TrendingUp className="w-4 h-4" /> {isEn ? "Best Matchups (Top 5)" : "有利な対面 TOP5（カモ）"}
                      </div>
                      {selectedChar.kamo && selectedChar.kamo.length > 0 ? (
                        <div className="space-y-1.5">
                          {selectedChar.kamo.slice(0, 5).map((k: any) => {
                            const enemy = getBrawlerInfo(k.brawler, locale);
                            return (
                              <div key={k.brawler} className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-950/20 border border-emerald-500/20">
                                <div className="flex items-center gap-2">
                                  <Avatar className="w-8 h-8 rounded-lg">
                                    <AvatarImage src={enemy.imageUrl} />
                                    <AvatarFallback>{k.brawler[0]}</AvatarFallback>
                                  </Avatar>
                                  <span className="text-xs font-bold text-zinc-200">{enemy.name}</span>
                                </div>
                                <div className="text-right">
                                  <div className="text-xs font-bold text-emerald-400">{k.win_rate}%</div>
                                  <div className="text-[10px] text-zinc-500">{isEn ? `${k.matches} games` : `${k.matches}戦`}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-xs text-zinc-500 py-2">
                          {isEn ? "Not enough sample data yet." : "十分なサンプルデータがありません"}
                        </div>
                      )}
                    </div>

                    {/* 不利対面 (天敵) */}
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-rose-400 mb-2.5">
                        <TrendingDown className="w-4 h-4" /> {isEn ? "Hardest Counters (Top 5)" : "不利な対面 TOP5（天敵）"}
                      </div>
                      {selectedChar.tenteki && selectedChar.tenteki.length > 0 ? (
                        <div className="space-y-1.5">
                          {selectedChar.tenteki.slice(0, 5).map((t: any) => {
                            const enemy = getBrawlerInfo(t.brawler, locale);
                            return (
                              <div key={t.brawler} className="flex items-center justify-between p-2.5 rounded-xl bg-rose-950/20 border border-rose-500/20">
                                <div className="flex items-center gap-2">
                                  <Avatar className="w-8 h-8 rounded-lg">
                                    <AvatarImage src={enemy.imageUrl} />
                                    <AvatarFallback>{t.brawler[0]}</AvatarFallback>
                                  </Avatar>
                                  <span className="text-xs font-bold text-zinc-200">{enemy.name}</span>
                                </div>
                                <div className="text-right">
                                  <div className="text-xs font-bold text-rose-400">{t.win_rate}%</div>
                                  <div className="text-[10px] text-zinc-500">{isEn ? `${t.matches} games` : `${t.matches}戦`}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-xs text-zinc-500 py-2">
                          {isEn ? "Not enough sample data yet." : "十分なサンプルデータがありません"}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </ScrollArea>
            </>
          )}
        </SheetContent>
      </Sheet>}
    </div>
  );
}
