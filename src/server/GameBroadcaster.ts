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
    game.on('over', (winner) => {
      game.players.forEach(({ id }) => {
        io.to(id).emit('game:over', { winner: winner?.name ?? null })
      })
    })
  }

  #sendChanges(): void {
    const { players, host, isRunning, mode } = this.#game
    const room: RoomState = {
      players: players.map(({ name, isPlaying }) => ({ name, isPlaying })),
      host: host?.name ?? null,
      isRunning,
      mode,
    }
    const spectrums = players.map(({ name, spectrum, score }) => ({ name, spectrum, score }))

    players.forEach((player) => {
      const own: GameState = {
        board: this.#visibleBoard(player),
        piece: player.piece?.state ?? null,
        nextKind: player.nextKind,
        score: player.score,
      }
      const opponents: OpponentSpectrum[] = spectrums.filter(({ name }) => name !== player.name)
      const to = this.#io.to(player.id)
      if (this.#isNew(player, 'room:state', room)) to.emit('room:state', room)
      if (this.#isNew(player, 'game:state', own)) to.emit('game:state', own)
      if (this.#isNew(player, 'game:spectrums', opponents)) to.emit('game:spectrums', opponents)
    })
  }

  /** Hidden here and not in the browser, where players could still find the blocks. */
  #visibleBoard({ board, isPlaying }: Player): Board {
    const { isRunning, mode } = this.#game
    return mode === 'invisible' && isRunning && isPlaying ? hideBlocks(board) : board
  }

  #isNew(player: Player, event: keyof ServerToClientEvents, payload: unknown): boolean {
    const sent = this.#lastSent.get(player) ?? new Map<string, string>()
    const json = JSON.stringify(payload)
    if (sent.get(event) === json) return false
    this.#lastSent.set(player, sent.set(event, json))
    return true
  }
}
