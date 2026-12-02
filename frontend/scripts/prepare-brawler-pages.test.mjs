import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchData, validCatalog, validStats, validTier } from './prepare-brawler-pages.mjs'

const stats = { score: 55, win_rate: 58, use_rate: 2.7, total_matches: 2827, sample_sufficient: true }
const tier = { characters: { amber: stats }, tiers: { S: ['amber'] }, metrics: { analyzed_matches: 2827 } }

test('accepts newly added brawlers with empty imageUrl while rejecting non-CDN image URLs', () => {
  assert.equal(validCatalog({ brawlers: [{ name: 'New Hero', nameJa: '新キャラ', imageUrl: '' }] }), true)
  assert.equal(validCatalog({ brawlers: [{ name: 'New Hero', nameJa: '新キャラ', imageUrl: 'https://cdn.brawlify.com/brawlers/borders/16000199.png' }] }), true)
  assert.equal(validCatalog({ brawlers: [{ name: 'New Hero', nameJa: '新キャラ', imageUrl: 'https://evil.example/x.png' }] }), false)
  assert.equal(validCatalog({ brawlers: [] }), false)
})

test('rejects invalid counts, percentages and incomplete Tier references', () => {
  assert.ok(validTier(tier))
  assert.equal(validStats({ ...stats, total_matches: -1 }), false)
  assert.equal(validStats({ ...stats, win_rate: 101 }), false)
  assert.equal(validStats({ ...stats, win_rate: null }), false)
  assert.equal(validTier({ ...tier, tiers: { S: ['missing'] } }), false)
})

test('recovers from a temporary API error without publishing fallback statistics', async () => {
  let calls = 0
  const data = await fetchData('https://example.com', '/meta/tier-list', validTier, async () => {
    calls++
    return calls === 1 ? { ok: false, status: 503 } : { ok: true, json: async () => tier }
  })
  assert.equal(calls, 2)
  assert.deepEqual(data, tier)
})

test('recovers from repeated transient 503 bursts with progressive backoff', async () => {
  let calls = 0
  const delays = []
  const data = await fetchData(
    'https://example.com',
    '/meta/characters/surge?type=gachi&rank_tier=all',
    validTier,
    async () => {
      calls++
      return calls <= 5 ? { ok: false, status: 503 } : { ok: true, json: async () => tier }
    },
    { sleep: async ms => { delays.push(ms) } },
  )
  assert.equal(calls, 6)
  assert.deepEqual(delays, [1500, 3000, 6000, 10000, 15000])
  assert.deepEqual(data, tier)
})

test('fails the build after transient 503 persists across all retries', async () => {
  let calls = 0
  await assert.rejects(
    fetchData(
      'https://example.com',
      '/meta/characters/surge?type=gachi&rank_tier=all',
      validTier,
      async () => { calls++; return { ok: false, status: 503 } },
      { sleep: async () => {} },
    ),
    /Cannot build character pages.*HTTP 503/,
  )
  assert.equal(calls, 6)
})

test('fails the build after repeated malformed responses', async () => {
  let calls = 0
  await assert.rejects(fetchData('https://example.com', '/meta/tier-list', validTier, async () => {
    calls++
    return { ok: true, json: async () => ({ ...tier, characters: { amber: { ...stats, total_matches: null } } }) }
  }), /Cannot build character pages/)
  assert.equal(calls, 3)
})
