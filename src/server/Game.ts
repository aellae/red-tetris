import { EventEmitter } from 'node:events'
import type { GameMode, Input } from '../shared/protocol.ts'
import { ClassicRound } from './ClassicRound.ts'
import { GameError } from './GameError.ts'
import { GameLoop } from './GameLoop.ts'
import { PieceSequence } from './PieceSequence.ts'
import { Player } from './Player.ts'
import type { Round, RoundResult } from './Round.ts'
import { TowersRound } from './TowersRound.ts'

/** Time a piece takes to fall one row. It never changes during a round. */
export const TICK_MS: Readonly<Record<Exclude<GameMode, 'towers'>, number>> = {
  classic: 500,
  invisible: 500,
  gravity: 160,
}

type GameEvents = {
  /** The player list or a field changed. */
  change: []
  /** The round ended. */
  over: [result: RoundResult]
}

/** A room: its players, and the round they are playing. */
export class Game extends EventEmitter<GameEvents> {
  readonly #random: () => number
  readonly #loop = new GameLoop()
  /** In joining order. */
  #players: readonly Player[] = []
  #round: Round | null = null
  #mode: GameMode = 'classic'

  constructor(random: () => number = Math.random) {
    super()
    this.#random = random
  }

  get players(): readonly Player[] {
    return this.#players
  }

  /** Whoever has been here longest, so the role passes on by itself when the host leaves. */
  get host(): Player | null {
    return this.#players[0] ?? null
  }

  get isRunning(): boolean {
    return this.#loop.isRunning
  }

  /** The mode of the current round, or of the last one between rounds. */
  get mode(): GameMode {
    return this.#mode
  }

  /** The current round, or the last one. */
  get round(): Round | null {
    return this.#round
  }

  isPlaying(player: Player): boolean {
    return this.#round?.isPlaying(player) ?? false
  }

  join(id: string, name: string): Player {
    if (this.isRunning) throw new GameError('already-running')
    if (this.#players.some((player) => player.name === name)) throw new GameError('name-taken')
    const player = new Player(id, name)
    this.#players = [...this.#players, player]
    this.emit('change')
    return player
  }

  leave(id: string): void {
    const leaving = this.#find(id)
    if (!leaving) return
    this.#players = this.#players.filter((player) => player !== leaving)
    if (this.isRunning) this.#round?.leave(leaving)
    this.#afterChange()
  }

  /**
   * Starts a round, or a new one after the last has ended.
   * Returns false if the request does not come from the host, or a round is running.
   */
  start(requestedBy: string, mode: GameMode = 'classic'): boolean {
    if (this.host?.id !== requestedBy || this.isRunning) return false
    const sequence = new PieceSequence(this.#random)
    const round =
      mode === 'towers'
        ? new TowersRound(this.#players, sequence)
        : new ClassicRound(this.#players, sequence, TICK_MS[mode])
    this.#round = round
    this.#mode = mode
    this.#loop.start(round.tickMs, () => {
      round.tick()
      this.#afterChange()
    })
    this.emit('change')
    return true
  }

  input(id: string, input: Input): void {
    const player = this.#find(id)
    if (!this.isRunning || !player || !this.isPlaying(player)) return
    this.#round?.input(player, input)
    this.#afterChange()
  }

  #afterChange(): void {
    const result = this.isRunning ? (this.#round?.result ?? null) : null
    if (result) {
      this.#loop.stop()
      this.#round?.end()
    }
    this.emit('change')
    if (result) this.emit('over', result)
  }

  #find(id: string): Player | undefined {
    return this.#players.find((player) => player.id === id)
  }
}
