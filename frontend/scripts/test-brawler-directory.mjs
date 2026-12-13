import assert from "node:assert/strict"
import { build } from "esbuild"
import { readFile } from "node:fs/promises"

const output = await build({ stdin: { contents: 'export * from "./src/lib/brawler-directory"; export { brawlerEntries } from "./src/lib/brawler-page-data"', resolveDir: process.cwd() }, bundle: true, format: "esm", platform: "node", write: false })
const { filterAndSortBrawlers: select, normalizeBrawlerSearch: normalize, brawlerEntries, directorySorts, directorySortsShort, directorySortsShortEn, brawlerRarityLabel, defaultSortDirection, sortDirectionLabel } = await import(`data:text/javascript;base64,${Buffer.from(output.outputFiles[0].contents).toString("base64")}`)
const stats = (win_rate, use_rate, total_matches, sample_sufficient = true) => ({ win_rate, use_rate, total_matches, sample_sufficient })
const entry = (slug, name, nameJa, global, gachi, rarity = null) => ({ slug, name, nameJa, imageUrl: "", rarity, directoryStats: { global, gachi } })
const entries = [
  entry("amber", "AMBER", "アンバー", stats(55, 2, 1000), stats(80, 3, 800), {id:6,name:"Legendary"}),
  entry("8-bit", "8-BIT", "8ビット", stats(90, 1, 3, false), null, {id:3,name:"Super Rare"}),
  entry("mr-p", "MR. P", "ミスターP", stats(60, 4, 2000), stats(50, 1, 500), {id:5,name:"Mythic"}),
  entry("larry-lawrie", "LARRY & LAWRIE", "ラリー＆ローリー", null, stats(90, 2, 1500), {id:4,name:"Epic"}),
  entry("new-hero", "NEW HERO", "新キャラ", stats(60, 4, 2000), stats(50, 1, 500)),
]
const original = structuredClone(entries)
const slugs = (query = "", sort = "japanese", cohort = "global", direction) => select(entries, query, sort, cohort, "ja", direction).map(entry => entry.slug)
assert.deepEqual(Object.keys(directorySorts), ["japanese", "rarity", "win_rate", "use_rate"])
assert.deepEqual(Object.keys(directorySortsShort), Object.keys(directorySorts), "Every sort needs a short button label")
assert.deepEqual(Object.keys(directorySortsShortEn), Object.keys(directorySorts), "Every sort needs a short English button label")
for (const label of Object.values(directorySortsShort)) assert.ok(label.length <= 4, `Short sort label too long for the phone picker: ${label}`)
assert.equal(normalize("ＡＭＢＥＲ"), "amber")
assert.deepEqual(slugs("あんばー"), ["amber"])
assert.deepEqual(slugs("ｱﾝﾊﾞｰ"), ["amber"])
assert.deepEqual(slugs(" 8bit "), ["8-bit"])
assert.deepEqual(slugs("ＭＲ Ｐ"), ["mr-p"])
assert.deepEqual(slugs("ラリー & ローリー"), ["larry-lawrie"])
assert.deepEqual(slugs("newhero"), ["new-hero"])
assert.deepEqual(slugs("not-a-character"), [])
assert.equal(slugs("　").length, entries.length)
assert.deepEqual(slugs("", "win_rate"), ["mr-p", "new-hero", "amber", "8-bit", "larry-lawrie"])
assert.deepEqual(slugs("", "win_rate", "gachi"), ["larry-lawrie", "amber", "mr-p", "new-hero", "8-bit"])
assert.deepEqual(slugs("", "use_rate"), ["mr-p", "new-hero", "amber", "8-bit", "larry-lawrie"])
assert.deepEqual(slugs("", "rarity"), ["amber", "mr-p", "larry-lawrie", "8-bit", "new-hero"])
assert.deepEqual(slugs("", "rarity", "gachi"), slugs("", "rarity"))
// Each sort can run both ways; "no data", "low sample" and unknown rarity stay at the end either way.
assert.deepEqual(Object.keys(defaultSortDirection), Object.keys(directorySorts), "Every sort needs a default direction")
assert.deepEqual(slugs("", "win_rate", "global", "desc"), slugs("", "win_rate"))
assert.deepEqual(slugs("", "win_rate", "global", "asc"), ["amber", "mr-p", "new-hero", "8-bit", "larry-lawrie"])
assert.deepEqual(slugs("", "use_rate", "global", "asc"), ["8-bit", "amber", "mr-p", "new-hero", "larry-lawrie"])
assert.deepEqual(slugs("", "rarity", "global", "asc"), ["8-bit", "larry-lawrie", "mr-p", "amber", "new-hero"])
assert.deepEqual(slugs("", "japanese", "global", "desc"), [...slugs("", "japanese")].reverse())
assert.equal(sortDirectionLabel("win_rate", "desc"), "高い順")
assert.equal(sortDirectionLabel("win_rate", "asc"), "低い順")
assert.equal(sortDirectionLabel("japanese", "desc"), "ん→あ")
assert.equal(sortDirectionLabel("use_rate", "asc", "en"), "Low→High")
assert.equal(brawlerRarityLabel(entries[0]), "レジェンドレア")
assert.equal(brawlerRarityLabel(entries[4]), "レア度不明")
const rarityFixture = [7, 2, 1, 6, 5, 4, 3].map(id => entry(`rarity-${id}`, `Rarity ${id}`, `キャラ${id}`, null, null, {id, name:`Rarity ${id}`}))
assert.deepEqual(select(rarityFixture, "", "rarity", "global").map(row => row.rarity.id), [7,6,5,4,3,2,1])
assert.equal(brawlerRarityLabel(rarityFixture[0]), "ウルトラレジェンドレア")
const sameRarity = entries.map(row => ({...row, rarity:{id:4,name:"Epic"}}))
assert.deepEqual(select(sameRarity, "", "rarity", "global").map(row=>row.slug), slugs("", "japanese"))
assert.deepEqual(slugs("", "japanese"), ["8-bit", "amber", "mr-p", "larry-lawrie", "new-hero"])
assert.deepEqual(entries, original, "Search and sorting must not mutate the input")
const fallbackSnapshot = {
  overview: {
    global: { characters: { RUBY: stats(50, 1, 100), AMBER: stats(50, 1, 100) }, tiers: { B: ["RUBY"] } },
    gachi: { characters: {}, tiers: {} },
  },
  catalog: [{ name: "Ruby", nameJa: "Ruby", imageUrl: "" }, { name: "Amber", nameJa: "アンバー（API）", imageUrl: "" }],
}
const fallbackNames = Object.fromEntries(brawlerEntries(fallbackSnapshot).map(row => [row.slug, row.nameJa]))
assert.equal(fallbackNames.ruby, "ルビー", "An untranslated API name must not replace the bundled Japanese name")
assert.equal(fallbackNames.amber, "アンバー（API）", "A real API translation still wins")
const snapshot = JSON.parse(await readFile(".seo-data/brawler-pages.json", "utf8"))
const actual = brawlerEntries(snapshot)
assert.equal(select(actual, "", "japanese", "global").length, actual.length)
for (const row of actual) {
  for (const cohort of ["global", "gachi"]) {
    const source = snapshot.overview[cohort].characters[row.name]
    assert.deepEqual(row.directoryStats[cohort], source?.total_matches > 0 ? { win_rate: source.win_rate, use_rate: source.use_rate, total_matches: source.total_matches, sample_sufficient: source.sample_sufficient === true } : null)
  }
}
console.log(`PASS: Japanese/English/kana search, punctuation, new characters, empty results, all sorts, cohorts, sample gates and ${actual.length} live entries`)
