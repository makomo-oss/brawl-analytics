"use client"

import Link from "@/components/document-link"
import { FanContentNotice } from "@/components/fan-content-notice"
import { ABOUT_REVISED } from "@/lib/about"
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

export default function AboutView() {
  const locale = useLocale()
  const revised = jstDate(ABOUT_REVISED, locale)

  if (locale === "en") {
    return <div className="arena-workspace max-w-4xl mx-auto space-y-6 sm:space-y-8">
      <header className="space-y-3">
        <h1 className={heading}>About BRAWL LAB &amp; Methodology</h1>
        <p className={text}>BRAWL LAB is a free, unofficial Brawl Stars fan tool providing player stats lookup, brawler tier lists, win rates by mode and map, matchup analytics, and a Ranked ban/pick draft assistant. Maintained by the BRAWL LAB Team.</p>
      </header>
      <Section id="operator" title="Site Information">
        <dl className="grid gap-3 sm:grid-cols-[10rem_1fr] text-sm leading-relaxed">
          <dt className="font-bold text-zinc-200">Site Name</dt>
          <dd className="text-muted-foreground">BRAWL LAB</dd>
          <dt className="font-bold text-zinc-200">Maintainer</dt>
          <dd className="text-muted-foreground">BRAWL LAB Team (independent unofficial fan project)</dd>
          <dt className="font-bold text-zinc-200">Editorial Policy</dt>
          <dd className="text-muted-foreground">We publish free, data-driven tier evaluations, matchup analyses, and Ranked strategy guides grounded in real match logs from the official Brawl Stars API.</dd>
          <dt className="font-bold text-zinc-200">Public Repository</dt>
          <dd className="text-muted-foreground break-all">
            <a href="https://github.com/makomo-oss/brawl-analytics" target="_blank" rel="noopener noreferrer" className={extLink}>
              https://github.com/makomo-oss/brawl-analytics
            </a>
          </dd>
          <dt className="font-bold text-zinc-200">Contact</dt>
          <dd className="text-muted-foreground">
            For feature requests, bug reports, data corrections, or removal inquiries, please use our <Link href="/contact" className={extLink}>Contact Form</Link>.
          </dd>
        </dl>
      </Section>
      <Section id="source" title="Data Sources">
        <p className={text}>All statistics, game metadata, and visual assets on this site come from the official API and community resources listed below:</p>
        <ul className={`${text} list-disc pl-5 space-y-2`}>
          <li><strong className="text-zinc-200">Official Brawl Stars API (Supercell)</strong>: Battle logs, player profiles, and club data. Match records are collected roughly every 30 minutes and include battles from players who look up or sync their stats on this site.</li>
          <li><strong className="text-zinc-200"><a href="https://brawlapi.com/" target="_blank" rel="noopener noreferrer" className={extLink}>Brawlify / BrawlAPI</a></strong>: Brawler, mode, map, profile icon, ranked badge, and gear/Star Power images (<code className="text-xs">cdn.brawlify.com</code>) and localized metadata.</li>
          <li><strong className="text-zinc-200"><a href="https://brawlstars.fandom.com/" target="_blank" rel="noopener noreferrer" className={extLink}>Brawl Stars Wiki (Fandom)</a></strong>: Supplementary rarity and localization details for newly released brawlers (used under <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer" className={extLink}>CC BY-SA</a>).</li>
          <li><strong className="text-zinc-200">BSInfo CDN (<code className="text-xs">cdn.bsinfox.com</code>)</strong>: Hypercharge icon images displayed on player profile pages.</li>
        </ul>
      </Section>
      <Section id="method" title="Statistical Methodology">
        <ul className={`${text} list-disc pl-5 space-y-2`}>
          <li>We aggregate battles from the past 60 days with heavier weighting on the most recent 30 days. Match counts reflect per-player battle entries (if multiple tracked players appear in one match, each entry is counted).</li>
          <li>&quot;Global&quot; includes all recorded battles, while &quot;Ranked (Mythic+)&quot; isolates Ranked matches played at Mythic rank or above. The two cohorts are never mixed.</li>
          <li>Tier scores combine win-rate strength relative to mode/map averages (70% weight) with pick rate (30% weight). Both Global and Ranked tiers use dynamic thresholds based on each scope&apos;s score distribution.</li>
          <li>Low-sample brawlers are conservatively dampened, and brawlers with fewer than 20 recorded entries are marked &quot;Low sample&quot; without a tier. Pages with insufficient data are excluded from search indexing.</li>
          <li>Recommended maps are ranked by the lower bound of the 95% confidence interval for win rate to prevent tiny-sample flukes from topping the list. Matchup and synergy rates are adjusted for team performance when a brawler appears on the opposing or allied side.</li>
        </ul>
      </Section>
      <Section id="update" title="Update Schedule">
        <p className={text}>Statistics are recomputed twice daily (around 19:00 UTC and 07:00 UTC) and reflected across pages within 5 minutes. Every stats page displays its latest aggregation timestamp.</p>
      </Section>
      <Section id="privacy" title="Player Data &amp; Privacy">
        <p className={text}>Stored battle logs are automatically purged after 60 days. Automatic stat syncing runs only when explicitly enabled on a player page. Public stats and machine-readable datasets never include personally identifiable information such as player tags. For details on Google AdSense, cookies, external transmissions, and contact form data, see our <Link href="/privacy" className={extLink}>Privacy Policy</Link>.</p>
      </Section>
      <Section id="data" title="Machine-Readable Data">
        <p className={text}>We publish structured indexes and JSON endpoints for researchers, tools, and AI assistants:</p>
        <ul className={`${text} list-disc pl-5 space-y-1`}>
          <li><a className={extLink} href="/llms.txt">/llms.txt</a> (site overview and current top brawlers)</li>
          <li><a className={extLink} href="/llms-full.txt">/llms-full.txt</a> (all brawler stats plus mode and map index)</li>
          <li><a className={extLink} href="/data/index.json">/data/index.json</a> (dataset directory)</li>
          <li><a className={extLink} href="/data/catalog.jsonld">/data/catalog.jsonld</a> (JSON-LD data catalog)</li>
        </ul>
      </Section>
      <Section id="citation" title="Citations &amp; Data Reuse">
        <p className={text}>You are welcome to cite or reuse statistics from this site and our public JSON endpoints (under /data/) in articles, videos, or tools free of charge, provided you credit &quot;BRAWL LAB (https://brawl-lab.sozai-hub.com)&quot; along with the aggregation timestamp. Rankings and win rates change with every update.</p>
      </Section>
      <Section id="disclaimer" title="Disclaimer">
        <p className={text}><FanContentNotice linkClassName={extLink} /> Statistics are informational estimates based on recorded matches and do not guarantee in-game outcomes. See our <Link href="/terms" className={extLink}>Terms of Service</Link> for full terms.</p>
      </Section>
      <p className="text-xs text-muted-foreground">
        {revised && <>Last revised: <time dateTime={revised.iso}>{revised.long}</time> · </>}
        <Link href="/terms" className={extLink}>Terms of Service</Link>
        {" · "}
        <Link href="/privacy" className={extLink}>Privacy Policy</Link>
        {" · "}
        <Link href="/contact" className={extLink}>Contact</Link>
        {" · "}
        <Link href="/tier" className={extLink}>View Brawler Tier List</Link>
      </p>
    </div>
  }

  return <div className="arena-workspace max-w-4xl mx-auto space-y-6 sm:space-y-8">
    <header className="space-y-3">
      <h1 className={heading}><span className="inline-block">ブロラボについて・</span><span className="inline-block">集計方法</span></h1>
      <p className={text}>ブロラボ（Brawl Lab）は、ブロスタ（Brawl Stars）の戦績検索、最強キャラのTier表、キャラ・モード・マップ別の勝率、ガチバトルのBAN・ピック支援を無料で提供する非公式ファンツールです。運営：ブロラボ運営チーム。</p>
    </header>
    <Section id="operator" title="運営者情報">
      <dl className="grid gap-3 sm:grid-cols-[9rem_1fr] text-sm leading-relaxed">
        <dt className="font-bold text-zinc-200">サイト名</dt>
        <dd className="text-muted-foreground">ブロラボ（Brawl Lab）</dd>
        <dt className="font-bold text-zinc-200">運営主体</dt>
        <dd className="text-muted-foreground">ブロラボ運営チーム（個人の非公式ファンプロジェクト）</dd>
        <dt className="font-bold text-zinc-200">運営・分析方針</dt>
        <dd className="text-muted-foreground">Brawl Stars公式APIから収集した実戦データをもとに、主観に偏らないTier評価・対面相性分析・ガチバトル攻略情報を無料で公開・改善しています。</dd>
        <dt className="font-bold text-zinc-200">公開リポジトリ</dt>
        <dd className="text-muted-foreground break-all">
          <a href="https://github.com/makomo-oss/brawl-analytics" target="_blank" rel="noopener noreferrer" className={extLink}>
            https://github.com/makomo-oss/brawl-analytics
          </a>
        </dd>
        <dt className="font-bold text-zinc-200">お問い合わせ</dt>
        <dd className="text-muted-foreground">
          機能要望・不具合報告・データ修正依頼・削除のご相談は<Link href="/contact" className={extLink}>お問い合わせフォーム</Link>より受け付けています。
        </dd>
      </dl>
    </Section>
    <Section id="source" title="データの出典">
      <p className={text}>本サイトの統計情報・ゲームデータ・各種アセットは、以下の公式APIおよびコミュニティ提供リソースをもとにしています。</p>
      <ul className={`${text} list-disc pl-5 space-y-2`}>
        <li><strong className="text-zinc-200">Brawl Stars 公式 API（Supercell）</strong>：対戦記録、プレイヤー戦績、クラブ情報の取得。対戦記録は約30分ごとに収集し、サイトで戦績を検索・同期したプレイヤーの対戦も含まれます。</li>
        <li><strong className="text-zinc-200"><a href="https://brawlapi.com/" target="_blank" rel="noopener noreferrer" className={extLink}>Brawlify / BrawlAPI</a></strong>：キャラクター・モード・マップ・プロフィールアイコン・ランクバッジ・装備アイコン等の画像（<code className="text-xs">cdn.brawlify.com</code>）およびローカライズ情報。</li>
        <li><strong className="text-zinc-200"><a href="https://brawlstars.fandom.com/" target="_blank" rel="noopener noreferrer" className={extLink}>Brawl Stars Wiki（Fandom）</a></strong>：新キャラクターのレア度や日本語表記の補完データ（<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer" className={extLink}>CC BY-SA</a> に基づき利用）。</li>
        <li><strong className="text-zinc-200">BSInfo CDN（<code className="text-xs">cdn.bsinfox.com</code>）</strong>：プレイヤー戦績ページにおけるハイパーチャージアイコン画像の表示。</li>
      </ul>
    </Section>
    <Section id="method" title="集計方法">
      <ul className={`${text} list-disc pl-5 space-y-2`}>
        <li>直近60日の対戦記録を集計し、特に直近30日のデータを重視します。件数は「プレイヤーごとの対戦件数」で、1試合に複数の記録されたプレイヤーがいればそれぞれ数えます。</li>
        <li>「全体」は記録されたすべての対戦、「ガチバトル（エリート以上）」はエリート以上のプレイヤーによるガチバトルだけを対象にし、2つのデータは混ぜずに集計します。</li>
        <li>Tierは、同じモード・マップの平均と比べた勝ちやすさ（重み70%）と使用率（重み30%）を組み合わせたスコアで決めます。全体Tier・ガチバトル Tierともに、対象条件のスコア分布に応じた動的基準で分類します。</li>
        <li>試合数が少ないキャラは評価を控えめにし、20件未満のキャラは「データ不足」としてTierを付けません。データが十分でないキャラ・マップのページは検索エンジンに登録しない設定にしています。</li>
        <li>おすすめマップは勝率の95%信頼区間の下限が高い順に表示し、少ない試合での偶然の高勝率を上位にしにくくしています。相性は、敵・味方にそのキャラがいる試合のチーム成績を補正した勝率です。</li>
      </ul>
    </Section>
    <Section id="update" title="更新頻度">
      <p className={text}>集計は1日2回（日本時間の4時ごろと16時ごろ）更新され、各ページには5分以内に反映されます。各ページには集計日時を表示しています。</p>
    </Section>
    <Section id="privacy" title="プレイヤーデータの扱い">
      <p className={text}>保存した対戦記録は60日を過ぎると削除します。自動同期はプレイヤーページでONにした場合だけ動作します。公開している統計やデータファイルにはプレイヤータグなどの個人を特定する情報を含めていません。広告配信（Google AdSense）やCookie、外部送信、お問い合わせ情報の取り扱いを含む詳細は<Link href="/privacy" className={extLink}>プライバシーポリシー</Link>をご確認ください。</p>
    </Section>
    <Section id="data" title="機械可読データ">
      <p className={text}>AIアシスタントや外部ツール向けに、集計データの一覧とJSONを公開しています。</p>
      <ul className={`${text} list-disc pl-5 space-y-1`}>
        <li><a className={extLink} href="/llms.txt">/llms.txt</a>（サイト概要と現在の上位キャラ）</li>
        <li><a className={extLink} href="/llms-full.txt">/llms-full.txt</a>（全キャラの統計とモード・マップ一覧）</li>
        <li><a className={extLink} href="/data/index.json">/data/index.json</a>（データ一覧）</li>
        <li><a className={extLink} href="/data/catalog.jsonld">/data/catalog.jsonld</a>（データカタログ）</li>
      </ul>
    </Section>
    <Section id="citation" title="引用・データ利用について">
      <p className={text}>本サイトおよび公開JSONデータ（/data/ 配下）の集計結果は、出典として「ブロラボ（https://brawl-lab.sozai-hub.com）」と集計日時を明記のうえ、記事・動画・AIアシスタントの回答等に無料で引用・利用できます。順位や勝率は集計のたびに変わります。</p>
    </Section>
    <Section id="disclaimer" title="免責事項">
      <p className={text}><FanContentNotice linkClassName={extLink} />統計は記録された対戦にもとづく参考値で、ゲームの結果を保証するものではありません。利用条件の詳細は<Link href="/terms" className={extLink}>利用規約</Link>をご確認ください。</p>
    </Section>
    <p className="text-xs text-muted-foreground">
      {revised && <>最終改訂：<time dateTime={revised.iso}>{revised.long}</time> · </>}
      <Link href="/terms" className={extLink}>利用規約</Link>
      {" · "}
      <Link href="/privacy" className={extLink}>プライバシーポリシー</Link>
      {" · "}
      <Link href="/contact" className={extLink}>お問い合わせ</Link>
      {" · "}
      <Link href="/tier" className={extLink}>最強キャラランキング（Tier表）を見る</Link>
    </p>
  </div>
}
