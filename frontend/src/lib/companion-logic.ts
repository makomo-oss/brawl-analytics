export type DraftTeam = "blue" | "red"

/**
 * Resolve ally and enemy picks from the perspective of the team currently picking.
 */
export function resolveTurnPicks(
  currentTurnTeam: DraftTeam,
  bluePicks: string[],
  redPicks: string[],
): { turnAllyPicks: string[]; turnEnemyPicks: string[] } {
  return currentTurnTeam === "blue"
    ? { turnAllyPicks: bluePicks, turnEnemyPicks: redPicks }
    : { turnAllyPicks: redPicks, turnEnemyPicks: bluePicks }
}

/**
 * Format an already-percentage-point advantage value (e.g. +5.0 for 55% avg win rate)
 * without rescaling or producing "-0.0%".
 */
export function formatSignedPercentagePoints(value: number): string {
  const normalized = Math.abs(value) < 0.05 ? 0 : value
  return normalized >= 0 ? `+${normalized.toFixed(1)}%` : `${normalized.toFixed(1)}%`
}
