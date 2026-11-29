import PrivacyView from "./privacy-view"
import { pageMetadata } from "@/lib/seo"
import { privacyCopy } from "@/lib/privacy"

export const metadata = pageMetadata(privacyCopy.title, privacyCopy.description, "/privacy")

export default function Page() {
  return <PrivacyView />
}
