import type { Socket } from 'socket.io'
import type {
  ClientToServerEvents,
  JoinRefusal,
  JoinReply,
  ServerToClientEvents,
} from '../shared/protocol.ts'
import { Game } from './Game.ts'
import { GameBroadcaster, type GameServer } from './GameBroadcaster.ts'
import { GameError } from './GameError.ts'
import { isInput, parseJoinRequest } from './validation.ts'

type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>

/** All the games in progress by room name, and the link between them and the sockets. */
export class Lobby {
  readonly #io: GameServer
  readonly #games = new Map<string, Game>()

  constructor(io: GameServer) {
    this.#io = io
    io.on('connection', (socket) => this.#welcome(socket))
  }

  get rooms(): readonly string[] {
    return [...this.#games.keys()]
  }

  #welcome(socket: GameSocket): void {
    /** The game this socket plays in. A socket joins one room at most. */
    let game: Game | null = null

    socket.on('room:join', (request: unknown, reply: unknown) => {
      if (typeof reply !== 'function') return
      const result = game ? refuse('already-joined') : this.#join(socket.id, request)
      if (result.ok) game = result.game
      reply((result.ok ? { ok: true } : result) satisfies JoinReply)
    })

    // The page only offers this to the host between rounds, so a refusal needs no answer.
    socket.on('game:start', () => void game?.start(socket.id))

    socket.on('game:input', (input: unknown) => {
      if (isInput(input)) game?.input(socket.id, input)
    })

    socket.on('disconnect', () => game?.leave(socket.id))
  }

  #join(id: string, request: unknown) {
    const names = parseJoinRequest(request)
    if (!names) return refuse('invalid-name')
    const game = this.#games.get(names.room) ?? this.#create(names.room)
    try {
      game.join(id, names.player)
      return { ok: true, game } as const
    } catch (error) {
      if (error instanceof GameError) return refuse(error.code)
      throw error
    }
  }

  #create(room: string): Game {
    const game = new Game()
    this.#games.set(room, game)
    new GameBroadcaster(this.#io, game)
    game.on('change', () => {
      if (game.players.length === 0) this.#games.delete(room)
    })
    return game
  }
}

const refuse = (reason: JoinRefusal) => ({ ok: false, reason }) as const
