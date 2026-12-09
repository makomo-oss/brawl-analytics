import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { build } from "esbuild"

async function importTs(entryPoint) {
  const out = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "esm",
    platform: "neutral",
    write: false,
    tsconfig: "tsconfig.json",
  })
  return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].contents).toString("base64")}`)
}

const search = await importTs("src/lib/player-search.ts")

// 1. shouldQueryNameSuggestions
assert.equal(search.shouldQueryNameSuggestions(""), false)
assert.equal(search.shouldQueryNameSuggestions("   "), false)
assert.equal(search.shouldQueryNameSuggestions("#"), false)
assert.equal(search.shouldQueryNameSuggestions("#PYLQGRJC"), false)
assert.equal(search.shouldQueryNameSuggestions("  #2PP  "), false)
assert.equal(search.shouldQueryNameSuggestions("たろう"), true)
assert.equal(search.shouldQueryNameSuggestions("  Taro  "), true)

// 2. shouldShowSuggestionPanel
assert.equal(search.shouldShowSuggestionPanel(false, "empty", 0, "たろう"), false)
assert.equal(search.shouldShowSuggestionPanel(true, "empty", 0, ""), false)
assert.equal(search.shouldShowSuggestionPanel(true, "empty", 0, "#PYLQGRJC"), false)
assert.equal(search.shouldShowSuggestionPanel(true, "idle", 0, "たろう"), false)
assert.equal(search.shouldShowSuggestionPanel(true, "searching", 0, "たろう"), true)
assert.equal(search.shouldShowSuggestionPanel(true, "empty", 0, "たろう"), true)
assert.equal(search.shouldShowSuggestionPanel(true, "results", 3, "たろう"), true)
assert.equal(search.shouldShowSuggestionPanel(true, "results", 0, "たろう"), false)

// 3. getSearchNoMatchGuidance (player)
const playerGuide = search.getSearchNoMatchGuidance("player", " テスト太郎 ")
assert.match(playerGuide.title, /「テスト太郎」/)
assert.match(playerGuide.reason, /仕様上/)
assert.match(playerGuide.tagInstruction, /#/)
assert.match(playerGuide.howToFindTag, /プロフィール/)
assert.ok(playerGuide.afterFirstSearch && playerGuide.afterFirstSearch.includes("次回からは名前でも検索"))
assert.doesNotMatch(playerGuide.tagInstruction, /#V99J0CCV8/i)
assert.doesNotMatch(playerGuide.footerHint, /#V99J0CCV8/i)

const emptyPlayerGuide = search.getSearchNoMatchGuidance("player", "   ")
assert.equal(emptyPlayerGuide.title, "一致するプレイヤーが見つかりませんでした")

// 4. getSearchNoMatchGuidance (club)
const clubGuide = search.getSearchNoMatchGuidance("club", "テストクラブ")
assert.match(clubGuide.title, /「テストクラブ」/)
assert.match(clubGuide.tagInstruction, /# から始まるクラブタグ/)
assert.doesNotMatch(clubGuide.tagInstruction, /#2YRPU8RVV/i)
assert.doesNotMatch(clubGuide.footerHint, /#2YRPU8RVV/i)
assert.equal(clubGuide.afterFirstSearch, undefined)

const emptyClubGuide = search.getSearchNoMatchGuidance("club", "")
assert.equal(emptyClubGuide.title, "一致するクラブが見つかりませんでした")

// 5. Integration wiring check across both search views
for (const viewPath of ["src/app/home-view.tsx", "src/app/player/player-view.tsx"]) {
  const src = await readFile(viewPath, "utf8")
  assert.match(src, /SuggestionEmptyGuidance/, `${viewPath} must render SuggestionEmptyGuidance`)
  assert.match(src, /SearchNoMatchNotice/, `${viewPath} must render SearchNoMatchNotice`)
  assert.match(src, /SearchTagHintFooter/, `${viewPath} must render SearchTagHintFooter`)
  assert.match(src, /shouldShowSuggestionPanel/, `${viewPath} must use shouldShowSuggestionPanel`)
}

console.log("PASS: player search no-match guidance logic and view wiring verified")
