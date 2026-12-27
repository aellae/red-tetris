import { clearLines, penaltyFor } from '../shared/board.ts'
import type { Input } from '../shared/protocol.ts'
import type { PieceSequence } from './PieceSequence.ts'
import type { Player } from './Player.ts'
import type { Round, RoundResult } from './Round.ts'

/** Tetris: the last player standing wins. Also runs the invisible and gravity modes. */
export class ClassicRound implements Round {
  readonly tickMs: number
  readonly #isSolo: boolean
  #players: readonly Player[]

  constructor(
    players: readonly Player[],
    sequence: PieceSequence,
    tickMs: number,
    clear = clearLines,
  ) {
    this.tickMs = tickMs
    this.#players = players
    this.#isSolo = players.length === 1
    players.forEach((player) => player.start(sequence, clear))
  }

  get result(): RoundResult | null {
    const remaining = this.#players.filter((player) => player.isPlaying)
    if (remaining.length > (this.#isSolo ? 0 : 1)) return null
    return { winner: remaining[0] ?? null, seconds: null }
  }

  isPlaying(player: Player): boolean {
    return player.isPlaying
  }

  input(player: Player, input: Input): void {
    this.#sendPenalties(player, player.apply(input))
  }

  /**
   * Everyone moves before any penalty is sent or the result is decided. So joining order gives
   * no advantage, and the last players going out on the same tick is a draw.
   */
  tick(): void {
    const results = this.#players.map((player) => ({ player, cleared: player.tick() }))
    results.forEach(({ player, cleared }) => this.#sendPenalties(player, cleared))
  }

  leave(player: Player): void {
    this.#players = this.#players.filter((other) => other !== player)
  }

  end(): void {}

  #sendPenalties(from: Player, cleared: number): void {
    const rows = penaltyFor(cleared)
    if (rows === 0) return
    this.#players
      .filter((player) => player !== from && player.isPlaying)
      .forEach((player) => player.receivePenalty(rows))
  }
}
