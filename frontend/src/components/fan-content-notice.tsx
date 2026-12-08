import { FAN_CONTENT_POLICY_URL } from "@/lib/site-sections"

export function FanContentNotice({ linkClassName = "text-primary hover:underline" }: { linkClassName?: string }) {
  return (
    <>
      このコンテンツは非公式であり、Supercellによって承認されたものではありません。詳しくは
      <a
        href={FAN_CONTENT_POLICY_URL}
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
