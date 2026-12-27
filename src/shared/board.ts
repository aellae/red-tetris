import {
  type FallingPiece,
  type PieceKind,
  type Rotation,
  pieceCells,
  turnClockwise,
} from './pieces.ts'

export const BOARD_WIDTH = 10
export const BOARD_HEIGHT = 20

/** `pieceId` lets the client tell which blocks still form a whole piece. */
export type Block = Readonly<{
  type: 'block'
  kind: PieceKind
  rotation: Rotation
  pieceId: number
}>
export type Cell = Block | Readonly<{ type: 'penalty' }> | null
export type Row = readonly Cell[]
/** Rows from top to bottom. */
export type Board = readonly Row[]

const rowsOf = (count: number, cell: Cell): Board =>
  Array.from({ length: count }, () => Array.from({ length: BOARD_WIDTH }, () => cell))

export const createBoard = (): Board => rowsOf(BOARD_HEIGHT, null)

/** Positions above the top row are free, so a piece can turn as soon as it spawns. */
export const collides = (board: Board, piece: FallingPiece): boolean =>
  pieceCells(piece).some(
    ({ x, y }) => x < 0 || x >= BOARD_WIDTH || y >= BOARD_HEIGHT || Boolean(board[y]?.[x]),
  )

/** Moves refused by a collision return the same piece object, so `===` tells if it moved. */
const ifFree = (board: Board, piece: FallingPiece, moved: FallingPiece): FallingPiece =>
  collides(board, moved) ? piece : moved

export const moveLeft = (board: Board, piece: FallingPiece): FallingPiece =>
  ifFree(board, piece, { ...piece, x: piece.x - 1 })

export const moveRight = (board: Board, piece: FallingPiece): FallingPiece =>
  ifFree(board, piece, { ...piece, x: piece.x + 1 })

export const moveDown = (board: Board, piece: FallingPiece): FallingPiece =>
  ifFree(board, piece, { ...piece, y: piece.y + 1 })

export const rotate = (board: Board, piece: FallingPiece): FallingPiece =>
  ifFree(board, piece, turnClockwise(piece))

/** Moves the piece down until it lands. */
export const drop = (board: Board, piece: FallingPiece): FallingPiece => {
  const moved = moveDown(board, piece)
  return moved === piece ? piece : drop(board, moved)
}

/** Writes the piece into the board. Blocks above the top row are lost. */
export const lockPiece = (board: Board, piece: FallingPiece, pieceId: number): Board => {
  const { kind, rotation } = piece
  const block: Block = { type: 'block', kind, rotation, pieceId }
  const covered = pieceCells(piece)
  return board.map((row, y) =>
    row.map((cell, x) => (covered.some((c) => c.x === x && c.y === y) ? block : cell)),
  )
}

/** Penalty rows are indestructible: only rows made entirely of blocks are cleared. */
const isComplete = (row: Row): boolean => row.every((cell) => cell?.type === 'block')

export type Clearing = Readonly<{ board: Board; cleared: number }>

export const clearLines = (board: Board): Clearing => {
  const kept = board.filter((row) => !isComplete(row))
  const cleared = board.length - kept.length
  return { board: [...rowsOf(cleared, null), ...kept], cleared }
}

/** Ids of the pieces that lost some of their four blocks. */
const brokenPieces = (board: Board): ReadonlySet<number> => {
  const ids = board.flat().flatMap((cell) => (cell?.type === 'block' ? [cell.pieceId] : []))
  const groups = Map.groupBy(ids, (id) => id)
  return new Set([...groups].filter(([, blocks]) => blocks.length < 4).map(([id]) => id))
}

/**
 * Lets each block of a broken piece fall by itself onto whatever is below it.
 * Whole pieces and penalty rows stay where they are.
 */
export const dropBroken = (board: Board): Board => {
  const broken = brokenPieces(board)
  const falls = (cell: Cell): boolean => cell?.type === 'block' && broken.has(cell.pieceId)
  // From the bottom up, so that blocks that fell are already in place for those above them.
  const columns = Array.from({ length: BOARD_WIDTH }, (_, x) =>
    board.reduceRight<readonly Cell[]>((below, row) => {
      const cell = row[x] ?? null
      if (!falls(cell)) return [cell, ...below]
      const top = below.findIndex((other) => other !== null)
      const free = top === -1 ? below.length : top
      return [...below.slice(0, free), cell, ...below.slice(free)]
    }, []),
  )
  return board.map((row, y) => row.map((_, x) => columns[x]?.[y] ?? null))
}

/** Clears lines, lets the broken pieces fall, and repeats while that completes new lines. */
export const clearAndDrop = (board: Board): Clearing => {
  const first = clearLines(board)
  if (first.cleared === 0) return first
  const next = clearAndDrop(dropBroken(first.board))
  return { board: next.board, cleared: first.cleared + next.cleared }
}

/** How many penalty rows each opponent receives when a player clears lines. */
export const penaltyFor = (cleared: number): number => Math.max(0, cleared - 1)

/** Pushes the pile up from below. Blocks pushed above the top row are lost. */
export const addPenaltyRows = (board: Board, count: number): Board =>
  [...board, ...rowsOf(count, { type: 'penalty' })].slice(-BOARD_HEIGHT)

/** Raises a piece until it no longer overlaps the pile, for use after the pile was pushed up. */
export const liftClear = (board: Board, piece: FallingPiece): FallingPiece =>
  collides(board, piece) ? liftClear(board, { ...piece, y: piece.y - 1 }) : piece

/** The board without its blocks, for the mode where landed pieces vanish. Penalty rows stay. */
export const hideBlocks = (board: Board): Board =>
  board.map((row) => row.map((cell) => (cell?.type === 'block' ? null : cell)))

/** Height of the highest block in each column, from left to right. */
export const spectrum = (board: Board): readonly number[] =>
  Array.from({ length: BOARD_WIDTH }, (_, x) => {
    const top = board.findIndex((row) => row[x])
    return top === -1 ? 0 : BOARD_HEIGHT - top
  })
