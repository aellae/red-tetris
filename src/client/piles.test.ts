import { describe, expect, it } from 'vitest'
import { PIECE_KINDS, pieceCells } from '../shared/pieces.ts'
import { PILES, PILE_HEIGHT, PILE_WIDTH } from './piles.ts'

describe.each(Object.entries(PILES))('%s pile', (_, pile) => {
  it('has every animal once', () => {
    expect(pile.map(({ kind }) => kind).toSorted()).toEqual(PIECE_KINDS)
  })

  it('fits its box, without overlaps', () => {
    const cells = pile.flatMap(pieceCells)
    expect(new Set(cells.map(({ x, y }) => `${x},${y}`)).size).toBe(cells.length)
    for (const { x, y } of cells) {
      expect(x >= 0 && x < PILE_WIDTH && y >= 0 && y < PILE_HEIGHT).toBe(true)
    }
  })
})
