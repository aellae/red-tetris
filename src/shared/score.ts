import type { GameMode } from './protocol.ts'

/** A race is scored by the winner's time, so the lowest score is the best. */
export const isRace = (mode: GameMode): boolean => mode === 'towers'

const LINE_POINTS = [0, 100, 300, 500, 800]

/**
 * Clearing several lines at once is worth more than clearing them one by one.
 * Only heavy gravity can clear more than four, and they are worth as much as four.
 */
export const lineScore = (cleared: number): number => LINE_POINTS[Math.min(cleared, 4)] ?? 0

/** Points for the rows a piece falls because the player pushed it, not gravity. */
export const dropScore = (drop: 'softDrop' | 'hardDrop', rows: number): number =>
  rows * (drop === 'hardDrop' ? 2 : 1)
