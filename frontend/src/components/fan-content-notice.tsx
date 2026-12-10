"use client"

import { getFanContentPolicyUrl } from "@/lib/site-sections"
import { useLocale } from "@/lib/locale-context"

export function FanContentNotice({ linkClassName = "text-primary hover:underline" }: { linkClassName?: string }) {
  const locale = useLocale()
  const url = getFanContentPolicyUrl(locale)
  if (locale === "en") {
    return (
      <>
        This content is not affiliated with, endorsed, sponsored, or specifically approved by Supercell and Supercell is not responsible for it. For more information see{" "}
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClassName}
        >
          Supercell&apos;s Fan Content Policy
        </a>
        .
      </>
    )
  }
  return (
    <>
      このコンテンツは非公式であり、Supercellによって承認されたものではありません。詳しくは
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClassName}
      >
        Supercellのファンコンテンツポリシー
      </a>
      をご覧ください。
    </>
  )
}
