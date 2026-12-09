import Link from "@/components/document-link"
import { FaqSection } from "@/components/faq-section"
import { PLAYER_FAQ } from "@/lib/faq"

// Shared by the Next layout and the Worker so /player stays one static shell:
// no query values or player data here.
export function PlayerHeader() {
  return <header className="mb-3 sm:mb-6 space-y-1 sm:space-y-2">
    <div className="arena-player-eyebrow">PLAYER &amp; CLUB ANALYTICS</div>
    <h1 className="text-[1.5rem] sm:text-4xl leading-tight font-extrabold tracking-tight">
      <span className="inline-block">ブロスタ</span>
      <span className="inline-block">戦績検索・勝率確認</span>
    </h1>
    <p className="text-xs sm:text-sm text-muted-foreground">プレイヤー名検索・タグ・クラブから自分のデータ・勝率・試合履歴を無料で分析。</p>
  </header>
}

export function PlayerFaq() {
  return <div className="mt-10 space-y-6">
    <section aria-labelledby="player-guide-title" className="rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4 sm:p-6 space-y-3">
      <h2 id="player-guide-title" className="font-bold text-lg">ブロスタ戦績の見方・確認手順</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        登録不要・無料で、プレイヤー名またはプレイヤータグ（#から始まる英数字）を入力するだけで最新の戦績・勝率を確認できます。
      </p>
      <ol className="text-sm leading-relaxed text-muted-foreground list-decimal pl-5 space-y-1.5">
        <li><strong className="text-zinc-200">名前またはタグで検索</strong>：記録済みのプレイヤーは名前で候補から選べます。名前で見つからない場合は、初回のみゲーム内プロフィールの「#」から始まるプレイヤータグで検索してください（クラブ検索にも対応）。</li>
        <li><strong className="text-zinc-200">基本戦績・試合履歴を確認</strong>：現在／最高トロフィー、ガチバトルの現在／最高ランク、直近バトル履歴を一覧表示します。</li>
        <li><strong className="text-zinc-200">勝率・期間別データを分析</strong>：同期した戦績から直近7・30・60日のキャラ別・モード別・マップ別勝率と全体平均差を比較でき、自動同期にも対応しています。</li>
      </ol>
      <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">
        直近の数試合だけで判断せず、30日単位のモード別・キャラ別勝率から「安定して勝てている得意枠」と「負けやすいマップ」を切り分けると、ガチバトルのピック精度が着実に上がります。
      </p>
      <nav aria-label="戦績活用ガイド" className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs sm:text-sm font-bold text-primary">
        <Link prefetch={false} href="/guides/player-stats-improvement-loop" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">戦績データを使った上達手順を見る</Link>
        <Link prefetch={false} href="/guides" className="inline-flex items-center min-h-9 sm:min-h-0 py-1 hover:underline">攻略ガイド一覧</Link>
      </nav>
    </section>
    <FaqSection id="faq-player" items={PLAYER_FAQ} />
  </div>
}
