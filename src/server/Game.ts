import { EventEmitter } from 'node:events'
import { clearAndDrop, clearLines } from '../shared/board.ts'
import { type GameMode, HOST_IDLE_MS, type Input } from '../shared/protocol.ts'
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
  gravity: 100,
}

export const MAX_PLAYERS = 8

type GameEvents = {
  /** The player list or a field changed. */
  change: []
  /** The round ended. */
  over: [result: RoundResult]
}

/** A room: its players, and the round they are playing. */
export class Game extends EventEmitter<GameEvents> {
  /** Whether the home page lists this room. Decided when it is opened. */
  readonly isPublic: boolean
  readonly #random: () => number
  readonly #loop = new GameLoop()
  /** In joining order, except that a host who was idle moves to the end. */
  #players: readonly Player[] = []
  #round: Round | null = null
  #hostTimer: NodeJS.Timeout | undefined
  #mode: GameMode = 'classic'

  constructor(isPublic = false, random: () => number = Math.random) {
    super()
    this.isPublic = isPublic
    this.#random = random
  }

  get players(): readonly Player[] {
    return this.#players
  }

  /** The first in line, so the role passes on by itself when the host leaves. */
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
    if (this.#players.length >= MAX_PLAYERS) throw new GameError('room-full')
    if (this.#players.some((player) => player.name === name)) throw new GameError('name-taken')
    const player = new Player(id, name)
    this.#players = [...this.#players, player]
    // Later players don't restart the wait, or a busy room would never get rid of an idle host.
    if (this.#players.length === 2) this.#waitForHost()
    this.emit('change')
    return player
  }

  leave(id: string): void {
    const leaving = this.#find(id)
    if (!leaving) return
    const wasHost = leaving === this.host
    this.#players = this.#players.filter((player) => player !== leaving)
    if (wasHost || this.#players.length < 2) this.#waitForHost()
    if (this.isRunning) this.#play((round) => round.leave(leaving))
    else this.emit('change')
  }

  /**
   * Starts a round, or a new one after the last has ended.
   * Returns false if the request does not come from the host, a round is running, or it fails.
   */
  start(requestedBy: string, mode: GameMode = 'classic'): boolean {
    if (this.host?.id !== requestedBy || this.isRunning) return false
    const round = this.#createRound(mode)
    if (!round) return false
    this.#round = round
    this.#mode = mode
    this.#loop.start(round.tickMs, () => this.#play((current) => current.tick()))
    this.#waitForHost()
    this.emit('change')
    return true
  }

  input(id: string, input: Input): void {
    const player = this.#find(id)
    if (!this.isRunning || !player || !this.isPlaying(player)) return
    this.#play((round) => round.input(player, input))
  }

  #createRound(mode: GameMode): Round | null {
    try {
      const sequence = new PieceSequence(this.#random)
      return mode === 'towers'
        ? new TowersRound(this.#players, sequence)
        : new ClassicRound(
            this.#players,
            sequence,
            TICK_MS[mode],
            mode === 'gravity' ? clearAndDrop : clearLines,
          )
    } catch (error) {
      console.error('Could not start a round', error)
      return null
    }
  }

  /** Every step of a running round goes through here: a tick, an input or a player leaving. */
  #play(step: (round: Round) => void): void {
    const round = this.#round
    if (!round) return
    const result = this.#resultAfter(step, round)
    if (result) this.#stop(round)
    this.emit('change')
    if (result) this.emit('over', result)
  }

  /**
   * An error that nobody catches would end the process, and with it every other room.
   * So it ends this round only, without a winner.
   */
  #resultAfter(step: (round: Round) => void, round: Round): RoundResult | null {
    try {
      step(round)
      return round.result
    } catch (error) {
      console.error('A round was stopped by an error', error)
      return { winner: null, seconds: null }
    }
  }

  #stop(round: Round): void {
    this.#loop.stop()
    try {
      round.end()
    } catch (error) {
      // After a physics error, freeing the physics world can fail too.
      console.error('Could not clean up a round', error)
    }
    this.#waitForHost()
  }

  /**
   * Only the host can start, so one who walked away would keep the others waiting for ever.
   * Restarts the wait, or just stops it during a round or when nobody else is there.
   */
  #waitForHost(): void {
    clearTimeout(this.#hostTimer)
    if (this.isRunning || this.#players.length < 2) return
    this.#hostTimer = setTimeout(() => this.#passHostOn(), HOST_IDLE_MS)
  }

  #passHostOn(): void {
    const [idle, ...others] = this.#players
    if (!idle) return
    this.#players = [...others, idle]
    this.#waitForHost()
    this.emit('change')
  }

  #find(id: string): Player | undefined {
    return this.#players.find((player) => player.id === id)
  }
}
