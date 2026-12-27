import type { Board, Cell } from '../shared/board.ts'
import { type FallingPiece, type PieceKind, pieceCells, spawnPiece } from '../shared/pieces.ts'

/** What a square shows: a piece colour, a penalty block, or nothing. */
export type Square = PieceKind | 'penalty' | null

const toSquare = (cell: Cell): Square => {
  if (cell === null) return null
  return cell.type === 'block' ? cell.kind : 'penalty'
}

const paint = (
  squares: readonly (readonly Square[])[],
  piece: FallingPiece,
): readonly (readonly Square[])[] => {
  const covered = pieceCells(piece)
  return squares.map((row, y) =>
    row.map((square, x) => (covered.some((c) => c.x === x && c.y === y) ? piece.kind : square)),
  )
}

/** The locked blocks with the falling piece on top. */
export const boardSquares = (board: Board, piece: FallingPiece | null) => {
  const squares = board.map((row) => row.map(toSquare))
  return piece ? paint(squares, piece) : squares
}

/** A 4 by 2 preview, which fits every piece as it spawns. */
export const previewSquares = (kind: PieceKind | null) => {
  const empty = [0, 1].map(() => [null, null, null, null])
  return kind ? paint(empty, spawnPiece(kind, 4)) : empty
}
