import type { Input } from '../shared/protocol.ts'
import type { Player } from './Player.ts'

export type RoundResult = Readonly<{
  /** Null after a draw, or when a round simply ends. */
  winner: Player | null
  /** How long it took, in modes that are a race. */
  seconds: number | null
}>

/** The rules of one round. `Game` runs it without knowing which mode it is. */
export interface Round {
  readonly tickMs: number
  /** Null while the round goes on. */
  readonly result: RoundResult | null
  isPlaying(player: Player): boolean
  tick(): void
  input(player: Player, input: Input): void
  leave(player: Player): void
  /** Frees what the round holds. Its last state can still be read. */
  end(): void
}
