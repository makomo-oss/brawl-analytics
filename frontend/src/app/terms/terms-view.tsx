"use client"

import Link from "@/components/document-link"
import { FanContentNotice } from "@/components/fan-content-notice"
import { TERMS_REVISED } from "@/lib/terms"
import { jstDate } from "@/lib/dates"
import { useLocale } from "@/lib/locale-context"

const card = "rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-3 min-w-0"
const heading = "text-[1.5rem] sm:text-4xl leading-tight font-extrabold tracking-tight bg-gradient-to-r from-primary via-purple-400 to-cyan-400 bg-clip-text text-transparent"
const text = "text-sm leading-relaxed text-muted-foreground break-words"
const extLink = "text-primary hover:underline"

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section id={id} aria-labelledby={`${id}-title`} className={card}>
    <h2 id={`${id}-title`} className="font-bold text-lg">{title}</h2>
    {children}
  </section>
}

export default function TermsView() {
  const locale = useLocale()
  const revised = jstDate(TERMS_REVISED, locale)

  if (locale === "en") {
    return <div className="arena-workspace max-w-4xl mx-auto space-y-6 sm:space-y-8">
      <header className="space-y-3">
        <h1 className={heading}>Terms of Service &amp; Disclaimer</h1>
        <p className={text}>These Terms of Service govern your use of BRAWL LAB (https://brawl-lab.sozai-hub.com, &quot;the Site&quot;), operated by the BRAWL LAB Team (&quot;we&quot;, &quot;us&quot;). By accessing or using the Site, you agree to these terms.</p>
      </header>

      <Section id="scope" title="1. Scope">
        <p className={text}>These Terms apply to all browsing, lookups, analytics tools, and public datasets (/data/, /llms.txt, etc.) provided on the Site. Privacy matters are governed separately by our <Link href="/privacy" className={extLink}>Privacy Policy</Link>.</p>
      </Section>

      <Section id="unofficial" title="2. Unofficial Fan Project">
        <p className={text}><FanContentNotice linkClassName={extLink} /></p>
        <p className={text}>The Site is an independent fan project with no affiliation with Supercell Oy or its subsidiaries. We cannot assist with in-game account recovery, bans, or billing issues.</p>
      </Section>

      <Section id="intellectual-property" title="3. Intellectual Property &amp; Data Citation">
        <p className={text}>All game names, icons, artwork, and related assets belong to Supercell Oy and their respective data/image providers (Brawlify, BrawlAPI, Brawl Stars Wiki, etc.).</p>
        <p className={text}>Original text, strategy guides, UI, and analytics code belong to the BRAWL LAB Team. However, our published statistics and machine-readable datasets (under /data/) may be freely cited or reused in articles, videos, research, or AI assistant answers as long as you credit &quot;BRAWL LAB (https://brawl-lab.sozai-hub.com)&quot; and the aggregation timestamp.</p>
      </Section>

      <Section id="prohibited" title="4. Prohibited Conduct">
        <p className={text}>When using the Site, you agree not to:</p>
        <ul className={`${text} list-disc pl-5 space-y-2`}>
          <li>Violate any applicable laws or regulations</li>
          <li>Send excessive automated traffic, scrape indiscriminately, or interfere with the normal operation of our servers or APIs</li>
          <li>Submit spam, false reports, or malicious scripts/formulas through the contact form or other inputs</li>
          <li>Tamper with site content or statistics in a way that harms our or any third party&apos;s reputation</li>
          <li>Harass, impersonate, or infringe the privacy of other users or players</li>
          <li>Commercially exploit the Site or related game assets in violation of Supercell&apos;s Fan Content Policy</li>
          <li>Engage in any other conduct we reasonably deem inappropriate</li>
        </ul>
      </Section>

      <Section id="service-change" title="5. Changes, Interruptions &amp; Termination">
        <p className={text}>We may modify, suspend, or discontinue all or part of the Site without prior notice due to maintenance, upstream API/CDN changes or outages, or force majeure. We are not liable for any damages resulting from such changes or downtime.</p>
      </Section>

      <Section id="disclaimer" title="6. Disclaimer of Warranties">
        <ul className={`${text} list-disc pl-5 space-y-2`}>
          <li>Tier lists, win rates, pick rates, matchup figures, and strategy guides on the Site are informational estimates derived from collected battle logs. We do not guarantee accuracy, completeness, freshness, fitness for a particular purpose, or in-game victories.</li>
          <li>Actual meta performance may differ due to API delays, balance patches, or sample skew.</li>
          <li>Except in cases of willful misconduct or gross negligence, we are not liable for any direct or indirect damages arising from your use or inability to use the Site.</li>
        </ul>
      </Section>

      <Section id="external-links" title="7. External Links &amp; Advertising">
        <p className={text}>The Site may contain links to third-party websites and advertisements served by third-party networks (such as Google AdSense). We are not responsible for any content, services, or products offered by external sites or advertisers.</p>
      </Section>

      <Section id="revision" title="8. Changes to These Terms">
        <p className={text}>We may revise these Terms without prior notice whenever necessary. Updated Terms take effect as soon as they are posted on this page.</p>
      </Section>

      <Section id="governing-law" title="9. Governing Law, Jurisdiction &amp; Contact">
        <p className={text}>These Terms are governed by the laws of Japan, and any disputes arising in connection with the Site shall be subject to the exclusive jurisdiction of the courts of Japan.</p>
        <p className={text}>For questions about these Terms, please reach out via our <Link href="/contact" className={extLink}>Contact Form</Link>.</p>
      </Section>

      <p className="text-xs text-muted-foreground">
        {revised && <>Effective / Last revised: <time dateTime={revised.iso}>{revised.long}</time> · </>}
        <Link href="/about" className={extLink}>About &amp; Methodology</Link>
        {" · "}
        <Link href="/privacy" className={extLink}>Privacy Policy</Link>
        {" · "}
        <Link href="/contact" className={extLink}>Contact</Link>
      </p>
    </div>
  }

  return <div className="arena-workspace max-w-4xl mx-auto space-y-6 sm:space-y-8">
    <header className="space-y-3">
      <h1 className={heading}>利用規約・免責事項</h1>
      <p className={text}>本規約は、ブロラボ運営チーム（以下「当運営」）が提供するウェブサイト「ブロラボ（Brawl Lab、URL：https://brawl-lab.sozai-hub.com、以下「本サイト」）」の利用条件を定めるものです。本サイトをご利用になる前に本規約をご確認いただき、同意のうえでご利用ください。</p>
    </header>

    <Section id="scope" title="第1条（適用範囲）">
      <p className={text}>本規約は、利用者と当運営との間における本サイトの閲覧・検索・分析ツール・公開データ（/data/ 配下および /llms.txt 等）の利用に関わる一切の関係に適用されます。プライバシーに関する事項は別途定める<Link href="/privacy" className={extLink}>プライバシーポリシー</Link>によるものとします。</p>
    </Section>

    <Section id="unofficial" title="第2条（非公式ファンツールとしての位置づけ）">
      <p className={text}><FanContentNotice linkClassName={extLink} /></p>
      <p className={text}>本サイトは Supercell Oy およびその関連会社とは一切関係のない個人の非公式ファンプロジェクトであり、ゲーム内アカウントの管理・復旧・課金トラブル等には対応できません。</p>
    </Section>

    <Section id="intellectual-property" title="第3条（知的財産権およびデータの引用）">
      <p className={text}>本サイトに表示されるゲームに関する名称・アイコン・画像・その他のゲーム資産に関する著作権および商標権は、Supercell Oy および各データ・画像提供元（Brawlify、BrawlAPI、Brawl Stars Wiki 等）に帰属します。</p>
      <p className={text}>本サイト独自の文章・攻略ガイド・UI・集計プログラムに関する権利は当運営に帰属します。ただし、本サイトが公開している統計結果および機械可読データ（/data/ 配下）は、出典として「ブロラボ（https://brawl-lab.sozai-hub.com）」および集計日時を明記のうえ、記事・動画・研究・AIアシスタントの回答等に無料で引用・利用できます。</p>
    </Section>

    <Section id="prohibited" title="第4条（禁止事項）">
      <p className={text}>利用者は、本サイトの利用にあたり、以下の行為をしてはなりません。</p>
      <ul className={`${text} list-disc pl-5 space-y-2`}>
        <li>法令または公序良俗に違反する行為</li>
        <li>本サイトのサーバー・ネットワーク・APIに過度な負荷をかける自動アクセス、無差別なスクレイピング、または正常な運営を妨害する行為</li>
        <li>お問い合わせフォーム等を利用したスパム送信、虚偽申告、不正なスクリプト・数式等の送信行為</li>
        <li>本サイトのコンテンツや統計データを改ざんし、当運営または第三者の信用を毀損する行為</li>
        <li>他の利用者・プレイヤーに対する誹謗中傷、なりすまし、プライバシー侵害につながる行為</li>
        <li>Supercellのファンコンテンツポリシーに反する形での本サイトまたは関連資産の商業的悪用</li>
        <li>その他、当運営が不適切と判断する行為</li>
      </ul>
    </Section>

    <Section id="service-change" title="第5条（サービスの変更・中断・終了）">
      <p className={text}>当運営は、システム保守、外部API（Brawl Stars公式API・画像CDN等）の仕様変更や障害、天災その他のやむを得ない事由により、利用者へ事前の通知なく本サイトの全部または一部の提供を変更・中断・終了することがあります。これにより利用者に生じた損害について、当運営は責任を負いません。</p>
    </Section>

    <Section id="disclaimer" title="第6条（免責事項）">
      <ul className={`${text} list-disc pl-5 space-y-2`}>
        <li>本サイトに掲載するTier表・勝率・使用率・相性データおよび攻略解説は、収集された対戦記録にもとづく参考情報であり、正確性・完全性・最新性・特定目的への適合性およびゲームでの勝利を保証するものではありません。</li>
        <li>外部APIの更新遅延、ゲームバランスの調整、サンプル数の偏り等により、実際のゲーム環境と数値が異なる場合があります。</li>
        <li>本サイトの利用または利用不能によって利用者に生じた直接的・間接的な損害について、当運営に故意または重過失がある場合を除き、一切の責任を負いません。</li>
      </ul>
    </Section>

    <Section id="external-links" title="第7条（外部リンクおよび広告）">
      <p className={text}>本サイトには外部ウェブサイトへのリンクや第三者配信事業者（Google AdSense 等）による広告が含まれる場合があります。リンク先または広告先で提供される情報・サービス・商品等について、当運営は一切の責任を負いません。</p>
    </Section>

    <Section id="revision" title="第8条（規約の変更）">
      <p className={text}>当運営は、必要と判断した場合には、利用者への事前の通知なく本規約を改定できるものとします。改定後の規約は、本ページに掲載した時点から効力を生じます。</p>
    </Section>

    <Section id="governing-law" title="第9条（準拠法・裁判管轄およびお問い合わせ）">
      <p className={text}>本規約の解釈および適用にあたっては日本法を準拠法とし、本サイトに関して当運営と利用者の間で紛争が生じた場合には、日本の裁判所を専属的合意管轄裁判所とします。</p>
      <p className={text}>本規約に関するお問い合わせは、<Link href="/contact" className={extLink}>お問い合わせフォーム</Link>よりご連絡ください。</p>
    </Section>

    <p className="text-xs text-muted-foreground">
      {revised && <>制定・最終改定：<time dateTime={revised.iso}>{revised.long}</time> · </>}
      <Link href="/about" className={extLink}>運営・集計方法</Link>
      {" · "}
      <Link href="/privacy" className={extLink}>プライバシーポリシー</Link>
      {" · "}
      <Link href="/contact" className={extLink}>お問い合わせ</Link>
    </p>
  </div>
}
