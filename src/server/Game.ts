import { EventEmitter } from 'node:events'
import { penaltyFor } from '../shared/board.ts'
import type { GameMode, Input } from '../shared/protocol.ts'
import { GameError } from './GameError.ts'
import { GameLoop } from './GameLoop.ts'
import { PieceSequence } from './PieceSequence.ts'
import { Player } from './Player.ts'

/** Time a piece takes to fall one row. It never changes during a round. */
export const TICK_MS: Readonly<Record<GameMode, number>> = {
  classic: 500,
  invisible: 500,
  gravity: 160,
}

type GameEvents = {
  /** The player list or a field changed. */
  change: []
  /** The round ended. There is no winner after a solo game or a draw. */
  over: [winner: Player | null]
}

/** A room: its players, and the round they are playing. */
export class Game extends EventEmitter<GameEvents> {
  readonly #random: () => number
  readonly #loop = new GameLoop()
  /** In joining order. */
  #players: readonly Player[] = []
  #isSolo = false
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

  join(id: string, name: string): Player {
    if (this.isRunning) throw new GameError('already-running')
    if (this.#players.some((player) => player.name === name)) throw new GameError('name-taken')
    const player = new Player(id, name)
    this.#players = [...this.#players, player]
    this.emit('change')
    return player
  }

  leave(id: string): void {
    if (!this.#find(id)) return
    this.#players = this.#players.filter((player) => player.id !== id)
    this.#afterChange()
  }

  /**
   * Starts a round, or a new one after the last has ended.
   * Returns false if the request does not come from the host, or a round is running.
   */
  start(requestedBy: string, mode: GameMode = 'classic'): boolean {
    if (this.host?.id !== requestedBy || this.isRunning) return false
    const sequence = new PieceSequence(this.#random)
    this.#players.forEach((player) => player.start(sequence))
    this.#isSolo = this.#players.length === 1
    this.#mode = mode
    this.#loop.start(TICK_MS[mode], () => this.#tick())
    this.emit('change')
    return true
  }

  input(id: string, input: Input): void {
    const player = this.#find(id)
    if (!this.isRunning || !player?.isPlaying) return
    this.#sendPenalties(player, player.apply(input))
    this.#afterChange()
  }

  /**
   * Everyone moves before any penalty is sent or the result is decided. So joining order gives
   * no advantage, and the last players going out on the same tick is a draw.
   */
  #tick(): void {
    const results = this.#players.map((player) => ({ player, cleared: player.tick() }))
    results.forEach(({ player, cleared }) => this.#sendPenalties(player, cleared))
    this.#afterChange()
  }

  #sendPenalties(from: Player, cleared: number): void {
    const rows = penaltyFor(cleared)
    if (rows === 0) return
    this.#players
      .filter((player) => player !== from && player.isPlaying)
      .forEach((player) => player.receivePenalty(rows))
  }

  #afterChange(): void {
    const remaining = this.#players.filter((player) => player.isPlaying)
    const isOver = this.isRunning && remaining.length <= (this.#isSolo ? 0 : 1)
    if (isOver) this.#loop.stop()
    this.emit('change')
    if (isOver) this.emit('over', remaining[0] ?? null)
  }

  #find(id: string): Player | undefined {
    return this.#players.find((player) => player.id === id)
  }
}
