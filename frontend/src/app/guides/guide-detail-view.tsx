"use client"

import Link from "@/components/document-link"
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Clock, Lightbulb, ShieldCheck } from "lucide-react"
import { getGuideBySlug, getGuides, type GuideArticle } from "@/lib/guides"
import { jstDate } from "@/lib/dates"
import { useLocale } from "@/lib/locale-context"

const card = "rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-3 min-w-0"
const text = "text-sm sm:text-[15px] leading-relaxed text-zinc-300/90 break-words"

export default function GuideDetailView({ guide: initialGuide }: { guide: GuideArticle }) {
  const locale = useLocale()
  const isEn = locale === "en"
  const guide = getGuideBySlug(initialGuide.slug, locale) ?? initialGuide
  const published = jstDate(guide.publishedAt, locale)
  const updated = jstDate(guide.updatedAt, locale)
  const otherGuides = getGuides(locale).filter(item => item.slug !== guide.slug)

  return <article className="arena-workspace max-w-4xl mx-auto space-y-6 sm:space-y-8">
    <nav aria-label={isEn ? "Breadcrumb" : "パンくずリスト"} className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      <Link href="/" className="hover:text-primary hover:underline">{isEn ? "Home" : "ホーム"}</Link>
      <span aria-hidden="true">/</span>
      <Link href="/guides" className="hover:text-primary hover:underline">{isEn ? "Guides" : "攻略ガイド"}</Link>
      <span aria-hidden="true">/</span>
      <span className="text-zinc-300 font-medium">{guide.shortTitle}</span>
    </nav>

    <header className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <span className="inline-flex items-center rounded-full bg-primary/15 border border-primary/30 px-2.5 py-0.5 font-bold text-primary">
          {guide.category}
        </span>
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          {isEn ? `~${guide.readingMinutes} min read` : `読了目安 約${guide.readingMinutes}分`}
        </span>
        {published && <span className="text-muted-foreground">{isEn ? "Published: " : "公開："}<time dateTime={published.iso}>{published.long}</time></span>}
        {updated && updated.iso !== published?.iso && <span className="text-muted-foreground">{isEn ? "Updated: " : "更新："}<time dateTime={updated.iso}>{updated.long}</time></span>}
      </div>

      <h1 className="text-2xl sm:text-4xl leading-tight font-extrabold tracking-tight text-zinc-50">
        {guide.title}
      </h1>

      <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
        {guide.lead}
      </p>
    </header>

    <section aria-labelledby="guide-takeaways-title" className="rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-6 space-y-3">
      <h2 id="guide-takeaways-title" className="font-bold text-base text-zinc-100 flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
        {isEn ? "Key Takeaways" : "この記事の要点"}
      </h2>
      <ul className="space-y-2 text-sm leading-relaxed text-zinc-200">
        {guide.takeaways.map(point => (
          <li key={point} className="flex items-start gap-2">
            <span className="text-primary font-bold" aria-hidden="true">•</span>
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </section>

    <nav aria-label={isEn ? "Table of contents" : "記事の目次"} className={card}>
      <p className="font-bold text-sm text-zinc-200 flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
        {isEn ? "Contents" : "目次"}
      </p>
      <ol className="list-decimal pl-5 space-y-1.5 text-sm text-muted-foreground">
        {guide.sections.map(section => (
          <li key={section.id}>
            <a href={`#${section.id}`} className="hover:text-primary hover:underline">
              {section.heading}
            </a>
          </li>
        ))}
      </ol>
    </nav>

    <div className="space-y-6">
      {guide.sections.map(section => (
        <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className={card}>
          <h2 id={`${section.id}-heading`} className="font-extrabold text-lg sm:text-xl text-zinc-100 leading-snug">
            {section.heading}
          </h2>
          {section.image && (
            <figure className="space-y-2 pt-1">
              <div className="overflow-hidden rounded-xl border border-zinc-800/90 bg-zinc-950 shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={section.image.src}
                  alt={section.image.alt}
                  width={section.image.width}
                  height={section.image.height}
                  loading="lazy"
                  decoding="async"
                  className="block w-full h-auto"
                />
              </div>
              <figcaption className="text-xs leading-relaxed text-muted-foreground">
                {section.image.caption}
              </figcaption>
            </figure>
          )}
          {section.paragraphs.map((paragraph, index) => (
            <p key={index} className={text}>{paragraph}</p>
          ))}
          {section.bullets && section.bullets.length > 0 && (
            <ul className="list-disc pl-5 space-y-2 text-sm leading-relaxed text-zinc-300/90 pt-1">
              {section.bullets.map(item => <li key={item}>{item}</li>)}
            </ul>
          )}
          {section.tip && (
            <aside className="mt-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs sm:text-sm leading-relaxed text-amber-100/90 flex items-start gap-2.5">
              <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <p><strong className="text-amber-300">{isEn ? "Pro Tip: " : "実戦のポイント："}</strong>{section.tip}</p>
            </aside>
          )}
        </section>
      ))}
    </div>

    <aside aria-labelledby="guide-author-title" className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary/15 border border-primary/30 text-primary shrink-0" aria-hidden="true">
          <ShieldCheck className="w-4 h-4" />
        </span>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{isEn ? "Written & Reviewed By" : "執筆・監修"}</p>
          <h2 id="guide-author-title" className="font-bold text-sm sm:text-base text-zinc-100">{isEn ? "BRAWL LAB Editorial Team" : "ブロラボ運営チーム"}</h2>
        </div>
      </div>
      <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
        {isEn
          ? "Our guides are grounded in 60-day match data and Ranked (Mythic+) statistics collected from the official Brawl Stars API, focusing on repeatable gameplay and draft fundamentals. Feedback and corrections are always welcome."
          : "Brawl Stars 公式 API から収集した直近60日の対戦データおよびガチバトル（エリート以上）の統計をもとに、再現しやすい立ち回り・ドラフト判断を整理・検証しています。内容のご指摘や改善要望は随時受け付けています。"}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium pt-0.5">
        <Link href="/about#operator" className="text-primary hover:underline">{isEn ? "About & Methodology" : "運営者情報・集計方法を見る"}</Link>
        <Link href="/contact" className="text-primary hover:underline">{isEn ? "Report an Issue or Suggest an Edit" : "記事の誤り・ご要望を連絡する"}</Link>
      </div>
    </aside>

    <section aria-labelledby="guide-related-tools" className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 sm:p-6 space-y-4">
      <h2 id="guide-related-tools" className="font-bold text-base sm:text-lg text-zinc-100">
        {isEn ? "Related Tools & Data" : "関連ツール・データを見る"}
      </h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {guide.relatedLinks.map(item => (
          <Link key={item.href} href={item.href} className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4 hover:border-primary/40 transition-colors block space-y-1.5">
            <span className="font-bold text-sm text-zinc-100 flex items-center justify-between gap-1">
              <span>{item.label}</span>
              <ArrowRight className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
            </span>
            <span className="block text-xs leading-relaxed text-muted-foreground">{item.description}</span>
          </Link>
        ))}
      </div>
    </section>

    <section aria-labelledby="guide-more-articles" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="guide-more-articles" className="font-bold text-base sm:text-lg text-zinc-100">{isEn ? "More Strategy Guides" : "他の攻略ガイド"}</h2>
        <Link href="/guides" className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          {isEn ? "All Guides" : "ガイド一覧へ"}
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {otherGuides.map(other => (
          <Link key={other.slug} href={`/guides/${other.slug}`} className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 hover:border-primary/40 transition-colors block space-y-1">
            <span className="text-[11px] font-bold text-primary">{other.category}</span>
            <span className="block font-bold text-sm text-zinc-100 leading-snug">{other.shortTitle}</span>
            <span className="block text-xs text-muted-foreground line-clamp-2">{other.description}</span>
          </Link>
        ))}
      </div>
    </section>
  </article>
}
