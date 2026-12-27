import { describe, expect, it } from 'vitest'
import {
  BOARD_WIDTH,
  type Board,
  addPenaltyRows,
  clearLines,
  createBoard,
  drop,
  lockPiece,
} from '../shared/board.ts'
import { type FallingPiece, PIECE_KINDS, type Rotation, spawnPiece } from '../shared/pieces.ts'
import { boardView, previewView } from './view.ts'

const place = (board: Board, piece: FallingPiece, id: number) =>
  lockPiece(board, drop(board, piece), id)

describe('boardView', () => {
  it.each(PIECE_KINDS.flatMap((kind) => ([0, 1, 2, 3] as const).map((r) => [kind, r] as const)))(
    'puts the animal for %s, turned %i times, exactly where the piece locked',
    (kind, rotation: Rotation) => {
      const piece: FallingPiece = { kind, rotation, x: 2, y: 5 }
      const { animals, squares } = boardView(lockPiece(createBoard(), piece, 9), null)
      expect(animals).toEqual([{ ...piece, key: 'piece-9' }])
      expect(squares.flat().every((square) => square === null)).toBe(true)
    },
  )

  it('tells apart two pieces of the same kind', () => {
    const o = spawnPiece('O', BOARD_WIDTH)
    const board = place(place(createBoard(), o, 1), o, 2)
    expect(boardView(board, null).animals.map(({ y }) => y).sort()).toEqual([16, 18])
  })

  it('turns what a line clear leaves of a piece into plain blocks', () => {
    // Two flat I pieces and an O fill the bottom row, and the O also reaches the row above.
    const board = [
      { kind: 'I', rotation: 0, x: 0, y: 0 },
      { kind: 'I', rotation: 0, x: 4, y: 0 },
      { kind: 'O', rotation: 0, x: 8, y: 0 },
    ].reduce((b, piece, id) => place(b, piece as FallingPiece, id), createBoard())
    expect(boardView(board, null).animals).toHaveLength(3)

    const { animals, squares } = boardView(clearLines(board).board, null)
    expect(animals).toEqual([])
    expect(squares[19]).toEqual([...Array(8).fill(null), 'O', 'O'])
  })

  it('shows penalty rows, and the falling piece on top', () => {
    const piece = spawnPiece('T', BOARD_WIDTH)
    const { squares, animals } = boardView(addPenaltyRows(createBoard(), 1), piece)
    expect(squares[19]).toEqual(Array(10).fill('penalty'))
    expect(animals).toEqual([{ ...piece, key: 'falling' }])
  })

  it('shows on request where the falling piece lands, under the piece itself', () => {
    const piece = spawnPiece('O', BOARD_WIDTH)
    const board = place(createBoard(), piece, 1)
    const landed = drop(board, piece)
    const guide = { ...landed, key: 'guide', isGuide: true }
    expect(boardView(board, piece, true).animals.slice(1)).toEqual([
      guide,
      { ...piece, key: 'falling' },
    ])
    // Nothing left to show once it is down.
    expect(boardView(board, landed, true).animals.slice(1)).toEqual([{ ...landed, key: 'falling' }])
  })
})

describe('previewView', () => {
  it('shows the next animal, or nothing', () => {
    expect(previewView('S').animals.map(({ kind }) => kind)).toEqual(['S'])
    expect(previewView(null).animals).toEqual([])
  })
})
