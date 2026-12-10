"use client"

import Link from "@/components/document-link"
import type { FaqItem } from "@/lib/faq"
import { useLocale } from "@/lib/locale-context"

// Opens the leading items in initial SSR HTML without height animation so
// primary Q&A copy is immediately readable with zero CLS and full FAQPage JSON-LD parity.
export function FaqSection({
  id,
  items,
  title,
  defaultOpenCount = 2,
}: {
  id: string
  items: FaqItem[]
  title?: string
  defaultOpenCount?: number
}) {
  const locale = useLocale()
  const resolvedTitle = title ?? (locale === "en" ? "Frequently Asked Questions" : "よくある質問")
  if (!items.length) return null
  return <section id={id} aria-labelledby={`${id}-title`} className="space-y-3 min-w-0">
    <h2 id={`${id}-title`} className="font-bold text-lg">{resolvedTitle}</h2>
    <div className="divide-y divide-border/40 rounded-2xl border border-zinc-800/80 bg-zinc-900/40">
      {items.map((item, index) => <details key={item.question} open={index < defaultOpenCount} className="group px-4 py-1 sm:px-5 sm:py-1.5">
        <summary className="cursor-pointer list-none font-bold text-sm text-zinc-200 flex min-h-11 items-center justify-between gap-3 py-2.5 sm:py-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 break-words">{item.question}</span>
          <span aria-hidden="true" className="shrink-0 text-muted-foreground transition-transform group-open:rotate-45">+</span>
        </summary>
        <p className="mt-1 pb-2 text-sm leading-relaxed text-muted-foreground break-words">{item.answer}</p>
        {item.links?.length ? <p className="pb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold">{item.links.map(link => <Link key={link.href} prefetch={false} href={link.href} className="inline-flex items-center min-h-9 sm:min-h-0 py-1 text-primary hover:underline">{link.label}</Link>)}</p> : null}
      </details>)}
    </div>
  </section>
}
