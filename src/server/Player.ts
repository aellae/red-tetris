import {
  type Board,
  addPenaltyRows,
  clearLines,
  createBoard,
  spectrum,
} from '../shared/board.ts'
import type { PieceKind } from '../shared/pieces.ts'
import type { Input } from '../shared/protocol.ts'
import { Piece } from './Piece.ts'
import type { PieceSequence } from './PieceSequence.ts'

/** One player's field. Knows nothing about opponents: `Game` handles those. */
export class Player {
  readonly id: string
  readonly name: string
  #board: Board = createBoard()
  #piece: Piece | null = null
  #sequence: PieceSequence | null = null

  constructor(id: string, name: string) {
    this.id = id
    this.name = name
  }

  get board(): Board {
    return this.#board
  }

  /** The falling piece, or null when the player is out or no game has started. */
  get piece(): Piece | null {
    return this.#piece
  }

  get isPlaying(): boolean {
    return this.#piece !== null
  }

  get nextKind(): PieceKind | null {
    return this.#piece && this.#sequence ? this.#sequence.at(this.#piece.id + 1) : null
  }

  get spectrum(): readonly number[] {
    return spectrum(this.#board)
  }

  start(sequence: PieceSequence): void {
    this.#board = createBoard()
    this.#sequence = sequence
    this.#spawn(0)
  }

  /** Applies a key press. Returns the number of lines cleared. */
  apply(input: Input): number {
    switch (input) {
      case 'left':
      case 'right':
      case 'rotate':
        this.#piece?.move(input, this.#board)
        return 0
      case 'softDrop':
        this.#piece?.move('down', this.#board)
        return 0
      case 'hardDrop':
        this.#piece?.move('drop', this.#board)
        return this.#lock()
    }
  }

  /**
   * Gravity: moves the piece down one row, or locks it if it had already landed.
   * Returns the number of lines cleared.
   */
  tick(): number {
    if (!this.#piece || this.#piece.move('down', this.#board)) return 0
    return this.#lock()
  }

  receivePenalty(rows: number): void {
    this.#board = addPenaltyRows(this.#board, rows)
    this.#piece?.liftClearOf(this.#board)
  }

  #lock(): number {
    if (!this.#piece) return 0
    const { board, cleared } = clearLines(this.#piece.lockInto(this.#board))
    this.#board = board
    this.#spawn(this.#piece.id + 1)
    return cleared
  }

  /** The player is out when the new piece does not fit. */
  #spawn(index: number): void {
    if (!this.#sequence) return
    const piece = new Piece(this.#sequence.at(index), index)
    this.#piece = piece.fits(this.#board) ? piece : null
  }
}
