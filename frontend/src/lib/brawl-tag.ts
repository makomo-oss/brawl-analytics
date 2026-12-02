export const VALID_BRAWL_TAG_PATTERN = /^[0289PYLQGRJCUVO]{3,15}$/i

/**
 * Normalize a Brawl Stars player/club tag to uppercase without leading '#'
 * and map commonly mistyped letter 'O' to digit '0'.
 */
export function normalizeBrawlTag(raw: string): string {
  return raw.trim().replace(/^#+/, "").trim().toUpperCase().replace(/O/g, "0")
}

/**
 * Check whether an input string consists solely of valid Brawl Stars tag characters
 * (including 'O' which normalizes to '0') within the 3-15 character range.
 */
export function isValidBrawlTagFormat(raw: string): boolean {
  const cleaned = raw.trim().replace(/^#+/, "").trim()
  return VALID_BRAWL_TAG_PATTERN.test(cleaned)
}
