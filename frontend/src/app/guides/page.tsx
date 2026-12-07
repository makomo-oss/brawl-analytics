import GuidesIndexView from "./guides-index-view"
import { pageMetadata } from "@/lib/seo"
import { guidesIndexCopy } from "@/lib/guides"

export const metadata = pageMetadata(guidesIndexCopy.title, guidesIndexCopy.description, "/guides")

export default function Page() {
  return <GuidesIndexView />
}
