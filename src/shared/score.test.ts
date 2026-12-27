import { expect, it } from 'vitest'
import { GAME_MODES } from './protocol.ts'
import { dropScore, isRace, lineScore } from './score.ts'

it.each([
  [0, 0],
  [1, 100],
  [2, 300],
  [3, 500],
  [4, 800],
  [6, 800],
])('gives for %i lines %i points', (cleared, points) => {
  expect(lineScore(cleared)).toBe(points)
})

it('gives 1 point per row for a soft drop and 2 for a hard drop', () => {
  expect(dropScore('softDrop', 1)).toBe(1)
  expect(dropScore('hardDrop', 18)).toBe(36)
})

it('only treats towers as a race', () => {
  expect(GAME_MODES.filter(isRace)).toEqual(['towers'])
})
