export const PIECE_KINDS = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'] as const
export type PieceKind = (typeof PIECE_KINDS)[number]

/** Number of clockwise quarter turns from the spawn state. */
export type Rotation = 0 | 1 | 2 | 3

/** `x` and `y` locate the top-left corner of the box the piece turns in. `y` grows downwards. */
export type FallingPiece = Readonly<{ kind: PieceKind; rotation: Rotation; x: number; y: number }>

export type Position = Readonly<{ x: number; y: number }>

/** Spawn states. Each box is square, so turning the box turns the piece around its centre. */
const SHAPES: Readonly<Record<PieceKind, readonly string[]>> = {
  I: ['....', '####', '....', '....'],
  J: ['#..', '###', '...'],
  L: ['..#', '###', '...'],
  O: ['##', '##'],
  S: ['.##', '##.', '...'],
  T: ['.#.', '###', '...'],
  Z: ['##.', '.##', '...'],
}

/** Side of the square box the piece turns in. */
export const boxSize = (kind: PieceKind): number => SHAPES[kind].length

/** Turns a position by 90 degrees clockwise inside a box of the given size. */
const turn = ({ x, y }: Position, size: number): Position => ({ x: size - 1 - y, y: x })

const shapeCells = (kind: PieceKind, rotation: Rotation): readonly Position[] => {
  const shape = SHAPES[kind]
  const spawnCells = shape.flatMap((row, y) =>
    [...row].flatMap((char, x) => (char === '#' ? [{ x, y }] : [])),
  )
  return Array.from({ length: rotation }).reduce<readonly Position[]>(
    (cells) => cells.map((cell) => turn(cell, shape.length)),
    spawnCells,
  )
}

/** The four board positions the piece covers. */
export const pieceCells = ({ kind, rotation, x, y }: FallingPiece): readonly Position[] =>
  shapeCells(kind, rotation).map((cell) => ({ x: cell.x + x, y: cell.y + y }))

/** A new piece, centred, with its highest blocks on the top row. */
export const spawnPiece = (kind: PieceKind, boardWidth: number): FallingPiece => ({
  kind,
  rotation: 0,
  x: Math.floor((boardWidth - SHAPES[kind].length) / 2),
  y: -SHAPES[kind].findIndex((row) => row.includes('#')),
})

export const turnClockwise = (piece: FallingPiece): FallingPiece => ({
  ...piece,
  rotation: ((piece.rotation + 1) % 4) as Rotation,
})

/**
 * All seven kinds in random order. Dealing whole bags avoids long droughts of one kind.
 * `random` returns a number in [0, 1), like Math.random, and is passed in to keep this testable.
 */
export const shuffledBag = (random: () => number): readonly PieceKind[] =>
  PIECE_KINDS.map((kind) => ({ kind, order: random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ kind }) => kind)
