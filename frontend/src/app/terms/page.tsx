import TermsView from "./terms-view"
import { pageMetadata } from "@/lib/seo"
import { termsCopy } from "@/lib/terms"

export const metadata = pageMetadata(termsCopy.title, termsCopy.description, "/terms")

export default function Page() {
  return <TermsView />
}
