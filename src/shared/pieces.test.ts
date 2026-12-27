import { describe, expect, it } from 'vitest'
import {
  PIECE_KINDS,
  type PieceKind,
  type Rotation,
  pieceCells,
  shuffledBag,
  spawnPiece,
  turnClockwise,
} from './pieces.ts'

const draw = (kind: PieceKind, rotation: Rotation, size: number) => {
  const cells = pieceCells({ kind, rotation, x: 0, y: 0 })
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) =>
      cells.some((cell) => cell.x === x && cell.y === y) ? '#' : '.',
    ).join(''),
  ).join(' ')
}

describe('rotation states', () => {
  // Copied by hand from the table on page 6 of the subject.
  it.each<[PieceKind, string[]]>([
    ['I', ['.... #### .... ....', '..#. ..#. ..#. ..#.', '.... .... #### ....', '.#.. .#.. .#.. .#..']],
    ['J', ['#.. ### ...', '.## .#. .#.', '... ### ..#', '.#. .#. ##.']],
    ['L', ['..# ### ...', '.#. .#. .##', '... ### #..', '##. .#. .#.']],
    ['O', ['## ##', '## ##', '## ##', '## ##']],
    ['S', ['.## ##. ...', '.#. .## ..#', '... .## ##.', '#.. ##. .#.']],
    ['T', ['.#. ### ...', '.#. .## .#.', '... ### .#.', '.#. ##. .#.']],
    ['Z', ['##. .## ...', '..# .## .#.', '... ##. .##', '.#. ##. #..']],
  ])('%s matches the subject', (kind, expected) => {
    const size = expected[0]!.split(' ').length
    expect(([0, 1, 2, 3] as const).map((r) => draw(kind, r, size))).toEqual(expected)
  })

  it('returns to the spawn state after four turns', () => {
    const piece = spawnPiece('T', 10)
    expect(turnClockwise(turnClockwise(turnClockwise(turnClockwise(piece))))).toEqual(piece)
  })
})

describe('spawnPiece', () => {
  it.each(PIECE_KINDS)('puts %s on the top row, centred', (kind) => {
    const cells = pieceCells(spawnPiece(kind, 10))
    const xs = cells.map(({ x }) => x)
    expect(Math.min(...cells.map(({ y }) => y))).toBe(0)
    expect(Math.min(...xs)).toBe(kind === 'O' ? 4 : 3)
  })
})

describe('shuffledBag', () => {
  it('holds each kind once, ordered by the given random numbers', () => {
    const numbers = [0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1]
    expect(shuffledBag(() => numbers.shift()!)).toEqual([...PIECE_KINDS].reverse())
  })
})
