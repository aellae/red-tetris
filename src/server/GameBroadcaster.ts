import type { Server } from 'socket.io'
import { type Board, hideBlocks } from '../shared/board.ts'
import type {
  ClientToServerEvents,
  GameState,
  OpponentSpectrum,
  RoomState,
  ServerToClientEvents,
} from '../shared/protocol.ts'
import type { Game } from './Game.ts'
import type { Player } from './Player.ts'
import { TowersRound } from './TowersRound.ts'

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents>

/** Sends each player of one game what they are allowed to see, whenever it changes. */
export class GameBroadcaster {
  readonly #io: GameServer
  readonly #game: Game
  /** What each player was last sent, so that one player's move is not resent to everybody. */
  readonly #lastSent = new WeakMap<Player, Map<string, string>>()

  constructor(io: GameServer, game: Game) {
    this.#io = io
    this.#game = game
    game.on('change', () => this.#sendChanges())
    game.on('over', ({ winner, seconds }) => {
      game.players.forEach(({ id }) => {
        io.to(id).emit('game:over', { winner: winner?.name ?? null, seconds })
      })
    })
  }

  #sendChanges(): void {
    const { players, host, isRunning, mode, isPublic } = this.#game
    const room: RoomState = {
      players: players.map((player) => ({
        name: player.name,
        isPlaying: this.#game.isPlaying(player),
      })),
      host: host?.name ?? null,
      isRunning,
      mode,
      isPublic,
    }
    players.forEach((player) => this.#send(player, 'room:state', room))

    if (this.#game.round instanceof TowersRound) this.#sendTowers(this.#game.round)
    else this.#sendFields()
  }

  #sendTowers(round: TowersRound): void {
    const { players } = this.#game
    const towers = players.flatMap((player) => {
      const state = round.towerOf(player)?.state
      return state ? [{ player, state }] : []
    })
    players.forEach((player) => {
      const opponents = towers
        .filter((tower) => tower.player !== player)
        .map(({ player: { name }, state }) => ({
          name,
          height: state.height,
          isHolding: state.holdMs > 0,
        }))
      this.#send(player, 'tower:state', round.towerOf(player)?.state ?? null)
      this.#send(player, 'tower:opponents', opponents)
    })
  }

  #sendFields(): void {
    const { players } = this.#game
    const spectrums = players.map(({ name, spectrum, score }) => ({ name, spectrum, score }))

    players.forEach((player) => {
      const own: GameState = {
        board: this.#visibleBoard(player),
        piece: player.piece?.state ?? null,
        nextKind: player.nextKind,
        score: player.score,
      }
      const opponents: OpponentSpectrum[] = spectrums.filter(({ name }) => name !== player.name)
      this.#send(player, 'game:state', own)
      this.#send(player, 'game:spectrums', opponents)
    })
  }

  /** Hidden here and not in the browser, where players could still find the blocks. */
  #visibleBoard({ board, isPlaying }: Player): Board {
    const { isRunning, mode } = this.#game
    return mode === 'invisible' && isRunning && isPlaying ? hideBlocks(board) : board
  }

  /** Sends nothing if the player already has exactly this. */
  #send<Event extends keyof ServerToClientEvents>(
    player: Player,
    event: Event,
    ...payload: Parameters<ServerToClientEvents[Event]>
  ): void {
    const sent = this.#lastSent.get(player) ?? new Map<string, string>()
    const json = JSON.stringify(payload)
    if (sent.get(event) === json) return
    this.#lastSent.set(player, sent.set(event, json))
    this.#io.to(player.id).emit(event, ...payload)
  }
}
