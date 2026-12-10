"use client"

import { Hash, HelpCircle, Info } from "lucide-react"
import { getSearchNoMatchGuidance, type SearchTarget } from "@/lib/player-search"
import { useLocale } from "@/lib/locale-context"

interface SuggestionEmptyGuidanceProps {
  target: SearchTarget
  query: string
  onSwitchToTag?: () => void
}

/**
 * Shown inside the suggestion dropdown when name search finishes with 0 matches.
 * Uses polite status semantics so screen readers announce the guidance without interrupting typing.
 */
export function SuggestionEmptyGuidance({ target, query, onSwitchToTag }: SuggestionEmptyGuidanceProps) {
  const locale = useLocale()
  const copy = getSearchNoMatchGuidance(target, query, locale)
  return (
    <div role="status" aria-live="polite" className="p-3.5 sm:p-4 text-left space-y-2.5">
      <div className="flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 text-[#ffce00] mt-0.5" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <p className="text-xs sm:text-sm font-bold text-white leading-snug">{copy.title}</p>
          <p className="text-xs text-[#b6c5e2] leading-relaxed">{copy.reason}</p>
          <p className="text-xs text-white/95 font-medium leading-relaxed">{copy.tagInstruction}</p>
        </div>
      </div>
      <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-[11px] sm:text-xs text-[#b6c5e2] space-y-1 leading-relaxed">
        <p className="flex items-center gap-1.5 font-semibold text-[#ffe359]">
          <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {locale === "en" ? "How to find your tag" : "タグの確認方法"}
        </p>
        <p>{copy.howToFindTag}</p>
        {copy.afterFirstSearch && <p className="text-[#94a3b8]">{copy.afterFirstSearch}</p>}
      </div>
      {onSwitchToTag && (
        <button
          type="button"
          onClick={onSwitchToTag}
          className="w-full inline-flex items-center justify-center gap-1.5 min-h-10 px-3 py-2 rounded-lg bg-[#ffce00]/15 hover:bg-[#ffce00]/25 border border-[#ffce00]/35 text-[#ffe359] text-xs font-bold transition-colors cursor-pointer"
        >
          <Hash className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{copy.switchButtonLabel}</span>
        </button>
      )}
    </div>
  )
}

interface SearchNoMatchNoticeProps {
  target: SearchTarget
  query: string
  onSwitchToTag?: () => void
  compact?: boolean
}

/**
 * Shown below the search bar when a submitted name search finds no matching record.
 */
export function SearchNoMatchNotice({ target, query, onSwitchToTag, compact = false }: SearchNoMatchNoticeProps) {
  const locale = useLocale()
  const copy = getSearchNoMatchGuidance(target, query, locale)
  return (
    <div
      role="alert"
      className={`rounded-xl bg-amber-500/10 border border-amber-400/30 text-left animate-in fade-in ${
        compact ? "mt-2.5 p-3.5 space-y-2.5" : "p-4 sm:p-5 space-y-3"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <Info className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-[#ffce00] mt-0.5" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <p className={`${compact ? "text-xs sm:text-sm" : "text-sm sm:text-base"} font-bold text-white leading-snug`}>
            {copy.title}
          </p>
          <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed">
            {copy.reason} {copy.tagInstruction}
          </p>
        </div>
      </div>

      <div className="rounded-lg bg-black/25 border border-white/10 px-3 py-2.5 text-xs text-[#b6c5e2] space-y-1 leading-relaxed">
        <p className="flex items-center gap-1.5 font-semibold text-[#ffe359]">
          <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {locale === "en" ? "How to find your tag" : "タグの確認方法"}
        </p>
        <p>{copy.howToFindTag}</p>
        {copy.afterFirstSearch && <p className="text-[#94a3b8]">{copy.afterFirstSearch}</p>}
      </div>

      {onSwitchToTag && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSwitchToTag}
            className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-2 rounded-lg bg-[#ffce00]/15 hover:bg-[#ffce00]/25 border border-[#ffce00]/40 text-[#ffe359] text-xs font-bold transition-colors cursor-pointer"
          >
            <Hash className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.switchButtonLabel}</span>
          </button>
        </div>
      )}
    </div>
  )
}

interface SearchTagHintFooterProps {
  target: SearchTarget
}

/**
 * Subtle footer inside suggestion dropdowns and multi-candidate modals when results exist,
 * helping users whose own account is not among same-name candidates.
 */
export function SearchTagHintFooter({ target }: SearchTagHintFooterProps) {
  const locale = useLocale()
  const copy = getSearchNoMatchGuidance(target, "", locale)
  return (
    <div className="px-3 sm:px-4 py-2.5 border-t border-white/10 bg-white/[0.03] text-[11px] sm:text-xs text-[#94a3b8] leading-relaxed">
      {copy.footerHint}
    </div>
  )
}
