import assert from "node:assert/strict"
import { build } from "esbuild"

const output = await build({ entryPoints: ["src/lib/draft-data.ts"], bundle: true, format: "esm", write: false })
const { draftDataUrls, cachedDraftDetails, fetchDraftBase, fetchDraftDetails, prefetchDraftData } = await import(`data:text/javascript;base64,${Buffer.from(output.outputFiles[0].contents).toString("base64")}`)
const originalFetch = globalThis.fetch
const calls = new Map()
let releaseDetails
const detailGate = new Promise(resolve => { releaseDetails = resolve })
let failDetails = false
let emptyDetails = false
globalThis.fetch = async url => {
  const parsed = new URL(url)
  calls.set(url, (calls.get(url) ?? 0) + 1)
  if (parsed.searchParams.get("include_details") === "true") {
    await detailGate
    if (failDetails) return new Response("unavailable", { status: 503 })
    if (emptyDetails) return Response.json({ characters: {} })
    if (parsed.searchParams.get("id") === "Tier & Norm Map") {
      return Response.json({
        tiers: { "S+": ["Mr. P"], S: ["amber"], A: ["colt"], "N/A": ["shelly"] },
        characters: {
          "Mr. P": { score: 54.1, matchups: {}, synergies: {} },
          amber: { score: 52.3, matchups: {}, synergies: {} },
          colt: { score: 50.0, matchups: {}, synergies: {} },
          shelly: { score: 45.0, sample_sufficient: false, matchups: {}, synergies: {} },
          orphan: { score: 49.0, matchups: {}, synergies: {} },
        },
      })
    }
    return Response.json({ characters: { amber: { score: 60, matchups: { shelly: 70 }, synergies: { emz: { lift: 3 } } } } })
  }
  if (parsed.searchParams.get("sub_type") === "mode") {
    if (parsed.searchParams.get("id") === "gemGrab") {
      return Response.json({
        tiers: { "S+": ["mrp"], S: ["amber"], A: ["colt"], "N/A": ["shelly"] },
        characters: {
          mrp: { score: 56.2 }, // normalized key + omitted sample_sufficient -> sufficient
          amber: { score: 55.0, sample_sufficient: false }, // insufficient -> undefined / null
          colt: { score: null, sample_sufficient: true }, // non-numeric -> undefined / null
          shelly: { score: 40.0, sample_sufficient: false },
        },
      })
    }
    return Response.json({ characters: { amber: { score: 55 } } })
  }
  return Response.json({ characters: { amber: { score: 60 } } })
}

try {
  const urls = draftDataUrls("https://example.com/api", "brawlBall", "Triple & Dribble")
  assert.equal(new URL(urls.base).searchParams.get("id"), "Triple & Dribble")
  assert.equal(new URL(urls.base).searchParams.get("mode"), "brawlBall")
  assert.equal(new URL(urls.details).searchParams.get("include_matchup_fallback"), "false")
  prefetchDraftData(urls)
  let detailResolved = false
  const pending = fetchDraftDetails(urls).then(data => { detailResolved = true; return data })
  const base = await fetchDraftBase(urls)
  assert.equal(base.characters.amber.score, 60)
  assert.equal(detailResolved, false, "BAN data resolves while the full pair request is still blocked")
  assert.equal(cachedDraftDetails(urls), undefined, "never mark incomplete Pick data ready")
  for (const count of calls.values()) assert.equal(count, 1, "prefetch and Start share each request")
  releaseDetails()
  const details = await pending
  assert.equal(details.characters.amber.mode_score, 55)
  assert.equal(details.characters.amber.matchups.shelly, 70)
  assert.equal(details.characters.amber.synergies.emz.lift, 3)
  details.characters.amber.matchups.shelly = 0
  assert.equal(cachedDraftDetails(urls).characters.amber.matchups.shelly, 70)
  assert.equal(base.characters.amber.mode_score, undefined, "base data is not overwritten")

  const other = draftDataUrls("https://example.com/api", "heist", "Different map")
  assert.equal(cachedDraftDetails(other), undefined, "map and mode contexts cannot mix")
  failDetails = true
  await assert.rejects(fetchDraftDetails(other), /503/)
  assert.equal(cachedDraftDetails(other), undefined)
  failDetails = false
  assert.equal((await fetchDraftDetails(other)).characters.amber.mode_score, 55)
  const empty = draftDataUrls("https://example.com/api", "knockout", "Empty map")
  emptyDetails = true
  await assert.rejects(fetchDraftDetails(empty), /データが不足/)
  assert.equal(cachedDraftDetails(empty), undefined, "empty detail response never enables Pick")

  emptyDetails = false
  const normUrls = draftDataUrls("https://example.com/api", "gemGrab", "Tier & Norm Map")
  const normDetails = await fetchDraftDetails(normUrls)
  assert.equal(normDetails.characters["Mr. P"].map_tier, "S+")
  assert.equal(normDetails.characters["Mr. P"].mode_tier, "S+")
  assert.equal(normDetails.characters["Mr. P"].mode_score, 56.2, "normalized key matches Mr. P <-> mrp when sample_sufficient is omitted")
  assert.equal(normDetails.characters.amber.map_tier, "S")
  assert.equal(normDetails.characters.amber.mode_score, undefined, "insufficient mode sample must not force 50")
  assert.equal(normDetails.characters.amber.mode_tier, null, "insufficient mode sample clears mode_tier")
  assert.equal(normDetails.characters.colt.map_tier, "A")
  assert.equal(normDetails.characters.colt.mode_score, undefined, "null mode score stays undefined")
  assert.equal(normDetails.characters.colt.mode_tier, null)
  assert.equal(normDetails.characters.shelly.map_tier, null, "N/A tier maps to null")
  assert.equal(normDetails.characters.shelly.mode_score, undefined)
  assert.equal(normDetails.characters.shelly.mode_tier, null)
  assert.equal(normDetails.characters.orphan.map_tier, null)
  assert.equal(normDetails.characters.orphan.mode_score, undefined, "missing mode entry stays undefined")
  assert.equal(normDetails.characters.orphan.mode_tier, null)

  console.log("PASS: independent BAN loading, shared prefetch requests, complete Pick data, encoded map/mode isolation, normalized mode lookup, tiers, sample_sufficient handling, copy safety and retry after failure")
} finally { globalThis.fetch = originalFetch }
