const LINE_POINTS = [0, 100, 300, 500, 800]

/** Clearing several lines at once is worth more than clearing them one by one. */
export const lineScore = (cleared: number): number => LINE_POINTS[cleared] ?? 0

/** Points for the rows a piece falls because the player pushed it, not gravity. */
export const dropScore = (drop: 'softDrop' | 'hardDrop', rows: number): number =>
  rows * (drop === 'hardDrop' ? 2 : 1)
