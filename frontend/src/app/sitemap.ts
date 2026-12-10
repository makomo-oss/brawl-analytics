import type { MetadataRoute } from "next"
import { getSnapshot } from "@/lib/server-brawler-pages"
import { brawlerEntries, brawlerPage } from "@/lib/brawler-page-data"
import { SITE_URL } from "@/lib/seo"
import { conditionIndex } from "@/lib/condition-pages"
import { GUIDES, GUIDES_REVISED } from "@/lib/guides"
import { ABOUT_REVISED } from "@/lib/about"
import { TERMS_REVISED } from "@/lib/terms"
import { localizePath } from "@/lib/i18n"

export const dynamic = "force-static"

function dualEntries(basePath: string, lastModified?: Date): MetadataRoute.Sitemap {
  const jaUrl = `${SITE_URL}${basePath}`
  const enUrl = `${SITE_URL}${localizePath(basePath, "en")}`
  const alternates = {
    languages: {
      ja: jaUrl,
      en: enUrl,
      "x-default": enUrl,
    },
  }
  return [
    { url: jaUrl, ...(lastModified ? { lastModified } : {}), alternates },
    { url: enUrl, ...(lastModified ? { lastModified } : {}), alternates },
  ]
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const snapshot = await getSnapshot()
  const details = brawlerEntries(snapshot).map(entry => brawlerPage(snapshot, entry.slug))
  const conditions = conditionIndex(snapshot)
  const staticLastModified: Record<string, string> = {
    "/guides": GUIDES_REVISED,
    "/about": ABOUT_REVISED,
    "/terms": TERMS_REVISED,
  }
  return [
    ...["/", "/tier", "/player", "/companion", "/brawlers", "/modes", "/maps", "/guides", "/about", "/terms"].flatMap(path =>
      dualEntries(path, staticLastModified[path] ? new Date(staticLastModified[path]) : undefined),
    ),
    ...GUIDES.flatMap(guide => dualEntries(`/guides/${guide.slug}`, new Date(guide.updatedAt))),
    ...[...conditions.modes, ...conditions.maps].flatMap(entry =>
      dualEntries(entry.path, entry.updatedAt ? new Date(entry.updatedAt) : undefined),
    ),
    ...details.flatMap(data => {
      if (!data || ![data.cohorts.global, data.cohorts.gachi].some(cohort => cohort.stats?.sample_sufficient)) return []
      const dates = [data.cohorts.global.updatedAt, data.cohorts.gachi.updatedAt]
        .filter((date): date is string => !!date && Number.isFinite(Date.parse(date)))
        .sort((a, b) => Date.parse(b) - Date.parse(a))
      return dualEntries(`/brawlers/${data.slug}`, dates.length ? new Date(dates[0]) : undefined)
    }),
  ]
}
