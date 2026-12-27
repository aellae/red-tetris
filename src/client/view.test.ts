import { expect, it } from 'vitest'
import { BOARD_WIDTH, addPenaltyRows, createBoard, drop, lockPiece } from '../shared/board.ts'
import { PIECE_KINDS, spawnPiece } from '../shared/pieces.ts'
import { boardSquares, previewSquares } from './view.ts'

it('shows penalty rows, locked blocks and the falling piece together', () => {
  const raised = addPenaltyRows(createBoard(), 1)
  const board = lockPiece(raised, drop(raised, spawnPiece('O', BOARD_WIDTH)), 0)
  const squares = boardSquares(board, spawnPiece('I', BOARD_WIDTH))
  expect(squares[0]).toEqual([null, null, null, 'I', 'I', 'I', 'I', null, null, null])
  expect(squares[18]).toEqual([null, null, null, null, 'O', 'O', null, null, null, null])
  expect(squares[19]).toEqual(Array(10).fill('penalty'))
})

it.each(PIECE_KINDS)('fits all of %s in the preview', (kind) => {
  expect(previewSquares(kind).flat().filter(Boolean)).toEqual(Array(4).fill(kind))
})

it('has an empty preview when no piece is coming', () => {
  expect(previewSquares(null).flat()).toEqual(Array(8).fill(null))
})
