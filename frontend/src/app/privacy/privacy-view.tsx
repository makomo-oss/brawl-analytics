import Link from "@/components/document-link"
import { FanContentNotice } from "@/components/fan-content-notice"
import { PRIVACY_REVISED } from "@/lib/privacy"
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

export default function PrivacyView() {
  const revised = jstDate(PRIVACY_REVISED)
  return <div className="arena-workspace max-w-4xl mx-auto space-y-6 sm:space-y-8">
    <header className="space-y-3">
      <h1 className={heading}>プライバシーポリシー</h1>
      <p className={text}>ブロラボ（Brawl Lab、URL：https://brawl-lab.sozai-hub.com、運営：ブロラボ運営チーム、以下「本サイト」）は、利用者のプライバシーを尊重し、広告配信・Cookie・外部送信・プレイヤーデータおよびお問い合わせ情報の取り扱いについて、以下のとおりプライバシーポリシーを定めます。</p>
    </header>

    <Section id="ads" title="広告配信について（Google AdSense）">
      <p className={text}>本サイトでは、第三者配信の広告サービス「Google AdSense（グーグルアドセンス）」を利用しています。</p>
      <p className={text}>Google やそのパートナーなどの第三者配信事業者は、利用者の興味に応じた広告（パーソナライズ広告）を表示するために Cookie（クッキー）を使用することがあります。Cookie を使用することで、本サイトや他のサイトへの過去のアクセス情報に基づき、利用者に適切な広告を配信します。</p>
      <p className={text}>
        利用者は{" "}
        <a href="https://myadcenter.google.com/" target="_blank" rel="noopener noreferrer" className={extLink}>Google マイ アド センター（広告設定）</a>
        {" "}からパーソナライズ広告を無効にできます。また、
        <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer" className={extLink}>www.aboutads.info</a>
        {" "}にアクセスすることで、パーソナライズ広告に使われる第三者配信事業者の Cookie を無効にすることもできます。
      </p>
      <p className={text}>
        Google やそのパートナーによるデータ収集・利用の詳細は、
        <a href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener noreferrer" className={extLink}>Google のサービスを使用するサイトやアプリから収集した情報の Google による使用</a>
        {" "}および{" "}
        <a href="https://policies.google.com/technologies/ads?hl=ja" target="_blank" rel="noopener noreferrer" className={extLink}>Google のポリシーと規約（広告）</a>
        {" "}をご確認ください。
      </p>
    </Section>

    <Section id="cookies" title="Cookie およびブラウザ保存データの利用">
      <p className={text}>本サイトでは、広告配信のための Cookie のほか、画面スクロール位置の復元やお問い合わせ時の遷移元URLの引き継ぎなど、利便性向上のためにブラウザのストレージ機能（sessionStorage / localStorage 等）を利用する場合があります。</p>
      <p className={text}>利用者はお使いのブラウザ設定から Cookie やブラウザストレージの保存を拒否・削除することができます。ただし、設定によっては一部機能が正しく動作しない場合があります。</p>
    </Section>

    <Section id="external-transmission" title="外部送信について">
      <p className={text}>本サイトの提供・表示・広告配信・お問い合わせ受付にあたり、以下の外部事業者・サービスへ利用者端末またはサーバー経由で情報が送信されます。</p>
      <ul className={`${text} list-disc pl-5 space-y-2`}>
        <li><strong className="text-zinc-200">Google LLC（Google AdSense）</strong>：広告の配信、表示最適化、効果測定および不正防止のため、Cookie、閲覧ページ情報、IPアドレス、端末・ブラウザ情報等が送信されます。</li>
        <li><strong className="text-zinc-200">Google LLC（Google Apps Script / Google スプレッドシート）</strong>：お問い合わせフォームから送信された際、入力内容および簡易な環境情報を本サイトのサーバー経由で送信し、管理用スプレッドシートに記録します。</li>
        <li><strong className="text-zinc-200">Cloudflare, Inc.（Cloudflare Pages / Workers）</strong>：コンテンツ配信（CDN）、セキュリティ保護および不正送信防止のために利用しています。お問い合わせのレート制限では接続元IPアドレスをSHA-256でハッシュ化し、一時的な回数制限のみに利用します。</li>
        <li><strong className="text-zinc-200">Brawlify CDN（<code className="text-xs">cdn.brawlify.com</code>）</strong>：キャラクター・モード・マップ・プロフィールアイコン・ランクバッジ・装備アイコン等の画像表示のため、ブラウザから画像リクエストが送信されます。</li>
        <li><strong className="text-zinc-200">BSInfo CDN（<code className="text-xs">cdn.bsinfox.com</code>）</strong>：プレイヤー戦績ページでハイパーチャージアイコン画像を表示するため、ブラウザから画像リクエストが送信されます。</li>
        <li><strong className="text-zinc-200">Supercell Oy（Brawl Stars 公式 API）</strong>：プレイヤー戦績検索および環境統計の集計のため、本サイトのサーバーサイドから公式APIへリクエストを送信し、公開されているプレイヤー情報・対戦記録を取得します。</li>
      </ul>
    </Section>

    <Section id="player-data" title="プレイヤーデータおよび対戦記録の扱い">
      <ul className={`${text} list-disc pl-5 space-y-2`}>
        <li>本サイトは、Supercell が提供する Brawl Stars 公式 API を通じて公開されているプレイヤー情報および対戦記録を取得し、環境統計の集計に利用しています。</li>
        <li>戦績の自動同期は、プレイヤーページで利用者が自動同期を ON にした場合のみ動作します。</li>
        <li>保存した対戦記録は60日を過ぎると自動的に削除されます。</li>
        <li>本サイトが公開している統計データおよび機械可読データ（/data/ 配下、/llms.txt 等）には、プレイヤータグなど個人を特定できる情報は含めていません。</li>
      </ul>
    </Section>

    <Section id="contact-data" title="お問い合わせフォームで取得する情報">
      <p className={text}>
        <Link href="/contact" className={extLink}>お問い合わせ・ご要望ページ</Link>
        から送信いただいた場合、入力された内容（種別・件名・本文・関連ページURL・任意でご記入いただいた返信先メールアドレスまたはX ID）および、不具合調査のための簡易な環境情報（デバイス種別・OS・ブラウザ名・画面サイズ）を取得し、Google Apps Script 経由で運営管理用の Google スプレッドシートに記録します。
      </p>
      <p className={text}>また、スパムや不正送信を防止する目的で、送信元情報をハッシュ化して一時的なレート制限のみに利用します。取得した情報は、お問い合わせへの確認・返信および本サイトの改善目的のみに利用し、法令に基づく場合を除き第三者へ提供・公開することはありません。</p>
    </Section>

    <Section id="minors" title="未成年者（13歳未満を含む）のご利用について">
      <p className={text}>13歳未満のお子様を含む未成年の方が本サイトを利用する場合、特に<Link href="/contact" className={extLink}>お問い合わせフォーム</Link>等で返信先メールアドレスやXのIDなどの情報を送信する際には、必ず保護者の方の同意を得たうえでご利用ください。本サイトは、保護者の同意なく13歳未満のお子様から意図的に個人情報を収集することはありません。</p>
      <p className={text}>お子様向けのパーソナライズ広告を制限したい場合は、保護者の方にて <a href="https://myadcenter.google.com/" target="_blank" rel="noopener noreferrer" className={extLink}>Google マイ アド センター</a> やお使いのブラウザ設定からパーソナライズ広告・Cookie を無効化してください。万一、保護者の同意なく情報が送信されたことが判明した場合は、<Link href="/contact" className={extLink}>お問い合わせフォーム</Link>よりご連絡いただければ速やかに削除対応いたします。</p>
    </Section>

    <Section id="disclaimer" title="免責事項・著作権">
      <p className={text}><FanContentNotice linkClassName={extLink} /></p>
      <p className={text}>本サイトに掲載する統計情報やコンテンツは可能な限り正確を期していますが、正確性・完全性・最新性を保証するものではありません。本サイトの利用および外部リンク先のサービス・コンテンツの利用によって生じた損害について、運営者は一切の責任を負いかねます。詳細は<Link href="/terms" className={extLink}>利用規約</Link>をご確認ください。</p>
    </Section>

    <Section id="changes" title="プライバシーポリシーの変更およびお問い合わせ">
      <p className={text}>本ポリシーは、法令の改正や本サイトの機能追加・変更に伴い、事前の予告なく改定することがあります。改定後のプライバシーポリシーは、本ページに掲載した時点で効力を生じるものとします。</p>
      <p className={text}>
        本ポリシーに関するご質問やデータ削除のご相談は、
        <Link href="/contact" className={extLink}>お問い合わせフォーム</Link>
        よりご連絡ください。
      </p>
    </Section>

    <p className="text-xs text-muted-foreground">
      {revised && <>制定・最終改定：<time dateTime={revised.iso}>{revised.long}</time> · </>}
      <Link href="/about" className={extLink}>運営・集計方法</Link>
      {" · "}
      <Link href="/terms" className={extLink}>利用規約</Link>
      {" · "}
      <Link href="/contact" className={extLink}>お問い合わせ</Link>
    </p>
  </div>
}
