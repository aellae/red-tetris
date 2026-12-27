import type { FallingPiece } from '../shared/pieces.ts'

export const PILE_WIDTH = 10
export const PILE_HEIGHT = 5

/** Every animal once, the right way up, stacked by hand. Decoration only: not part of any game. */
export const PILES: Readonly<Record<'left' | 'right', readonly FallingPiece[]>> = {
  left: [
    { kind: 'J', rotation: 0, x: 0, y: 3 },
    { kind: 'T', rotation: 0, x: 3, y: 3 },
    { kind: 'I', rotation: 0, x: 6, y: 3 },
    { kind: 'O', rotation: 0, x: 1, y: 2 },
    { kind: 'L', rotation: 0, x: 6, y: 2 },
    { kind: 'S', rotation: 0, x: 3, y: 1 },
    { kind: 'Z', rotation: 0, x: 0, y: 0 },
  ],
  right: [
    { kind: 'I', rotation: 0, x: 0, y: 3 },
    { kind: 'O', rotation: 0, x: 4, y: 3 },
    { kind: 'T', rotation: 0, x: 6, y: 3 },
    { kind: 'J', rotation: 0, x: 0, y: 2 },
    { kind: 'S', rotation: 0, x: 1, y: 1 },
    { kind: 'L', rotation: 0, x: 4, y: 1 },
    { kind: 'Z', rotation: 0, x: 3, y: 0 },
  ],
}
