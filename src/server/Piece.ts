import {
  type Board,
  BOARD_WIDTH,
  collides,
  drop,
  liftClear,
  lockPiece,
  moveDown,
  moveLeft,
  moveRight,
  rotate,
} from '../shared/board.ts'
import { type FallingPiece, type PieceKind, spawnPiece } from '../shared/pieces.ts'

const MOVES = { left: moveLeft, right: moveRight, down: moveDown, rotate, drop }
export type Move = keyof typeof MOVES

/** A falling piece. It remembers where it is; the shared engine decides where it can go. */
export class Piece {
  readonly id: number
  #state: FallingPiece

  constructor(kind: PieceKind, id: number) {
    this.id = id
    this.#state = spawnPiece(kind, BOARD_WIDTH)
  }

  get state(): FallingPiece {
    return this.#state
  }

  fits(board: Board): boolean {
    return !collides(board, this.#state)
  }

  /** Returns false if something was in the way. */
  move(move: Move, board: Board): boolean {
    const before = this.#state
    this.#state = MOVES[move](board, before)
    return this.#state !== before
  }

  liftClearOf(board: Board): void {
    this.#state = liftClear(board, this.#state)
  }

  lockInto(board: Board): Board {
    return lockPiece(board, this.#state, this.id)
  }
}
