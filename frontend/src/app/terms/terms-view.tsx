import Link from "@/components/document-link"
import { FanContentNotice } from "@/components/fan-content-notice"
import { TERMS_REVISED } from "@/lib/terms"
import { jstDate } from "@/lib/dates"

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
  const revised = jstDate(TERMS_REVISED)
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
