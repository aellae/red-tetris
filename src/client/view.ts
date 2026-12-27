import { type Block, type Board, type Cell, drop } from '../shared/board.ts'
import { type FallingPiece, type PieceKind, pieceCells, spawnPiece } from '../shared/pieces.ts'

/** What a square shows: a leftover block, a penalty block, or nothing. */
export type Square = PieceKind | 'penalty' | null
/** A piece shown as a whole animal. */
export type Animal = FallingPiece & Readonly<{ key: string; isGuide?: boolean }>
export type View = Readonly<{
  squares: readonly (readonly Square[])[]
  animals: readonly Animal[]
}>

type PlacedBlock = Readonly<{ block: Block; x: number; y: number }>

const blocksOf = (board: Board): readonly PlacedBlock[] =>
  board.flatMap((row, y) =>
    row.flatMap((block, x) => (block?.type === 'block' ? [{ block, x, y }] : [])),
  )

/** The locked pieces that still have all four blocks. A line clear leaves a piece with fewer. */
const wholePieces = (board: Board): ReadonlyMap<number, FallingPiece> => {
  const groups = Map.groupBy(blocksOf(board), ({ block }) => block.pieceId)
  return new Map(
    [...groups].flatMap(([id, blocks]) => {
      const first = blocks[0]
      if (!first || blocks.length < 4) return []
      // Both lists run row by row, so the first block tells where the piece's box is.
      const { kind, rotation } = first.block
      const cells = pieceCells({ kind, rotation, x: 0, y: 0 })
      const top = Math.min(...cells.map(({ y }) => y))
      const left = Math.min(...cells.filter(({ y }) => y === top).map(({ x }) => x))
      return [[id, { kind, rotation, x: first.x - left, y: first.y - top }] as const]
    }),
  )
}

const toSquare = (cell: Cell, whole: ReadonlyMap<number, FallingPiece>): Square => {
  if (cell === null) return null
  if (cell.type === 'penalty') return 'penalty'
  return whole.has(cell.pieceId) ? null : cell.kind
}

/** Where the piece would land. Only a picture: the server alone decides where it locks. */
const guideFor = (board: Board, piece: FallingPiece): readonly Animal[] => {
  const landed = drop(board, piece)
  return landed.y === piece.y ? [] : [{ ...landed, key: 'guide', isGuide: true }]
}

/** Whole pieces and the falling one as animals, everything else as squares. */
export const boardView = (board: Board, piece: FallingPiece | null, hasGuide = false): View => {
  const whole = wholePieces(board)
  const locked = [...whole].map(([id, place]) => ({ ...place, key: `piece-${id}` }))
  return {
    squares: board.map((row) => row.map((cell) => toSquare(cell, whole))),
    // The falling piece comes last, so it is drawn over its guide.
    animals: piece
      ? [...locked, ...(hasGuide ? guideFor(board, piece) : []), { ...piece, key: 'falling' }]
      : locked,
  }
}

/** A 4 by 2 preview, which fits every piece as it spawns. */
export const previewView = (kind: PieceKind | null): View => ({
  squares: [0, 1].map(() => [null, null, null, null]),
  animals: kind ? [{ ...spawnPiece(kind, 4), key: kind }] : [],
})
