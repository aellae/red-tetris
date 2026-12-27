import type { Input } from '../shared/protocol.ts'
import { TARGET_HEIGHT } from '../shared/towers.ts'
import type { PieceSequence } from './PieceSequence.ts'
import type { Player } from './Player.ts'
import type { Round, RoundResult } from './Round.ts'
import { TOWER_TICK_MS, Tower } from './Tower.ts'

/** After this long without a key press from anyone, the round ends without a winner. */
export const IDLE_MS = 60_000

/**
 * A race: the first tower to stay above the line long enough wins. Nobody is eliminated, so
 * without the idle limit a round that everyone abandons would keep the room closed for ever.
 */
export class TowersRound implements Round {
  readonly tickMs = TOWER_TICK_MS
  readonly #towers: Map<Player, Tower>
  readonly #isSolo: boolean
  readonly #targetHeight: number
  #ticks = 0
  /** Ticks since anyone last pressed a key. */
  #idleTicks = 0

  constructor(players: readonly Player[], sequence: PieceSequence, targetHeight = TARGET_HEIGHT) {
    this.#towers = new Map(players.map((player) => [player, new Tower(sequence)]))
    this.#isSolo = players.length === 1
    this.#targetHeight = targetHeight
  }

  get result(): RoundResult | null {
    const finished = [...this.#towers].filter(([, tower]) => tower.hasHeld)
    if (finished.length > 0) {
      const winner = finished.length === 1 ? finished[0]![0] : null
      return { winner, seconds: (this.#ticks * TOWER_TICK_MS) / 1000 }
    }
    if (this.#towers.size <= (this.#isSolo ? 0 : 1)) {
      return { winner: [...this.#towers.keys()][0] ?? null, seconds: null }
    }
    if (this.#idleTicks * TOWER_TICK_MS >= IDLE_MS) return { winner: null, seconds: null }
    return null
  }

  towerOf(player: Player): Tower | undefined {
    return this.#towers.get(player)
  }

  isPlaying(player: Player): boolean {
    return this.#towers.has(player)
  }

  tick(): void {
    this.#ticks++
    this.#idleTicks++
    this.#towers.forEach((tower) => tower.tick(this.#targetHeight))
  }

  input(player: Player, input: Input): void {
    this.#idleTicks = 0
    this.#towers.get(player)?.apply(input)
  }

  leave(player: Player): void {
    this.#towers.get(player)?.free()
    this.#towers.delete(player)
  }

  end(): void {
    this.#towers.forEach((tower) => tower.free())
  }
}
