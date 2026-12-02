import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { build } from "esbuild"

async function importTs(entryPoint) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: "esm",
    platform: "neutral",
    tsconfig: "tsconfig.json",
    write: false,
  })
  const b64 = Buffer.from(result.outputFiles[0].contents).toString("base64")
  return import(`data:text/javascript;base64,${b64}`)
}

const { normalizeBrawlTag, isValidBrawlTagFormat } = await importTs("src/lib/brawl-tag.ts")
const { resolveTurnPicks, formatSignedPercentagePoints } = await importTs("src/lib/companion-logic.ts")

// Issue #4: Tag normalization & strict Brawl Stars tag character checks
assert.equal(normalizeBrawlTag(" #v99jOccv8 "), "V99J0CCV8")
assert.equal(normalizeBrawlTag("##2yrpuorvv"), "2YRPU0RVV")
assert.equal(isValidBrawlTagFormat("Taro"), false, "Alphanumeric name with invalid tag chars must not match tag format")
assert.equal(isValidBrawlTagFormat("Kenji"), false, "Alphanumeric name with invalid tag chars must not match tag format")
assert.equal(isValidBrawlTagFormat("V99J0CCV8"), true)
assert.equal(isValidBrawlTagFormat("v99joccv8"), true, "O is allowed and normalized to 0")
assert.equal(isValidBrawlTagFormat("#2YRPU8RVV"), true)
assert.equal(isValidBrawlTagFormat("AB"), false, "Below min length 3")
assert.equal(isValidBrawlTagFormat("2".repeat(16)), false, "Above max length 15")
assert.equal(isValidBrawlTagFormat("2".repeat(3)), true, "Lower boundary length 3")
assert.equal(isValidBrawlTagFormat("2".repeat(15)), true, "Upper boundary length 15")

// Issue #2: Matchup advantage formatting must not double percentage points
assert.equal(formatSignedPercentagePoints(5.0), "+5.0%")
assert.equal(formatSignedPercentagePoints(-3.24), "-3.2%")
assert.equal(formatSignedPercentagePoints(0), "+0.0%")
assert.equal(formatSignedPercentagePoints(-0.01), "+0.0%")

// Issue #2: Pick phase perspective switches with currentTurnTeam
const blueTurn = resolveTurnPicks("blue", ["colt"], ["shelly", "bull"])
assert.deepEqual(blueTurn, { turnAllyPicks: ["colt"], turnEnemyPicks: ["shelly", "bull"] })
const redTurn = resolveTurnPicks("red", ["colt"], ["shelly", "bull"])
assert.deepEqual(redTurn, { turnAllyPicks: ["shelly", "bull"], turnEnemyPicks: ["colt"] })

// Source invariants for UI components
const companionSource = await readFile("src/app/companion/companion-view.tsx", "utf8")
assert.ok(!companionSource.includes("matchupAdvantage * 100 / 50"), "2x matchupAdvantage bug must be removed")
assert.ok(companionSource.includes("resolveTurnPicks(currentTurnTeam, bluePicks, redPicks)"), "Pick suggestions must use currentTurnTeam perspective")

const playerViewSource = await readFile("src/app/player/player-view.tsx", "utf8")
assert.ok(playerViewSource.includes("activeSyncAbortRef"), "handleSync/handleSyncClub must abort superseded requests")
assert.ok(playerViewSource.includes("activeSyncSeqRef"), "handleSync/handleSyncClub must track request generation")
assert.ok(!playerViewSource.includes("/^[A-Za-z0-9]{3,15}$/"), "Over-broad alphanumeric tag regex must be removed")

const autoSyncSource = await readFile("src/app/player/player-auto-sync.tsx", "utf8")
assert.ok(autoSyncSource.includes("normalizeBrawlTag(playerTag)"), "player-auto-sync must apply O->0 tag normalization")
assert.ok(autoSyncSource.includes("localStorage.getItem") && autoSyncSource.includes("try {"), "localStorage access must be guarded with try/catch")

console.log("PASS: Issue #2 and #4 frontend logic and component invariants verified")
