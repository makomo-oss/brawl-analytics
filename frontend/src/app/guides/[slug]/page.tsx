import { notFound } from "next/navigation"
import type { Metadata } from "next"
import GuideDetailView from "../guide-detail-view"
import { GUIDES, getGuideBySlug } from "@/lib/guides"
import { pageMetadata } from "@/lib/seo"

export function generateStaticParams() {
  return GUIDES.map(guide => ({ slug: guide.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const guide = getGuideBySlug(slug)
  if (!guide) return {}
  return pageMetadata(guide.title, guide.description, `/guides/${guide.slug}`)
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const guide = getGuideBySlug(slug)
  if (!guide) notFound()
  return <GuideDetailView guide={guide} />
}
