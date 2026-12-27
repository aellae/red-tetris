import type { Socket } from 'socket.io'
import type {
  ClientToServerEvents,
  JoinRefusal,
  JoinReply,
  ScoreEntry,
  ServerToClientEvents,
} from '../shared/protocol.ts'
import { isRace } from '../shared/score.ts'
import { Game } from './Game.ts'
import { GameBroadcaster, type GameServer } from './GameBroadcaster.ts'
import { GameError } from './GameError.ts'
import { RoomList } from './RoomList.ts'
import type { RoundResult } from './Round.ts'
import type { ScoreStore } from './ScoreStore.ts'
import { RateLimiter } from './RateLimiter.ts'
import { isGameMode, isInput, parseJoinRequest } from './validation.ts'

const LEADERBOARD_SIZE = 10
export const MAX_ROOMS = 100
/** Well above what held keys send, which is about 50 per second for two at once. */
export const INPUTS_PER_SECOND = 100
/** The page asks once every 2 seconds at most, unless the player keeps pressing "Try again". */
export const JOINS_PER_SECOND = 5

type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>

/** All the games in progress by room name, and the link between them and the sockets. */
export class Lobby {
  readonly #io: GameServer
  readonly #scores: ScoreStore
  readonly #games = new Map<string, Game>()
  readonly #roomList: RoomList

  constructor(io: GameServer, scores: ScoreStore) {
    this.#io = io
    this.#scores = scores
    this.#roomList = new RoomList(io)
    io.on('connection', (socket) => this.#welcome(socket))
  }

  get rooms(): readonly string[] {
    return [...this.#games.keys()]
  }

  #welcome(socket: GameSocket): void {
    /** The game this socket plays in. A socket joins one room at most. */
    let game: Game | null = null
    const inputLimit = new RateLimiter(INPUTS_PER_SECOND)
    const joinLimit = new RateLimiter(JOINS_PER_SECOND)

    this.#sendLeaderboard(socket)
    this.#roomList.show(socket)

    socket.on('room:join', (request: unknown, reply: unknown) => {
      // Like inputs, a flood of requests gets no answer at all.
      if (!joinLimit.allows() || typeof reply !== 'function') return
      const result = game ? refuse('already-joined') : this.#join(socket.id, request)
      if (result.ok) {
        game = result.game
        this.#roomList.hide(socket)
      }
      reply((result.ok ? { ok: true } : result) satisfies JoinReply)
    })

    // The page only offers this to the host between rounds, so a refusal needs no answer.
    socket.on('game:start', (mode: unknown) => {
      if (isGameMode(mode)) game?.start(socket.id, mode)
    })

    socket.on('game:input', (input: unknown) => {
      // Every input can cause an answer, so a flood of them is dropped before it costs anything.
      if (inputLimit.allows() && isInput(input)) game?.input(socket.id, input)
    })

    socket.on('disconnect', () => game?.leave(socket.id))
  }

  /** Without it the page shows no scores, but the game works. An uncaught error would end every room. */
  #sendLeaderboard(socket: GameSocket): void {
    try {
      socket.emit('leaderboard', this.#scores.topOfEachMode(LEADERBOARD_SIZE))
    } catch (error) {
      console.error('Could not read scores', error)
    }
  }

  #join(id: string, request: unknown) {
    const wanted = parseJoinRequest(request)
    if (!wanted) return refuse('invalid-name')
    const existing = this.#games.get(wanted.room)
    if (!existing && this.#games.size >= MAX_ROOMS) return refuse('server-full')
    const game = existing ?? this.#create(wanted.room, wanted.isPublic)
    try {
      game.join(id, wanted.player)
      return { ok: true, game } as const
    } catch (error) {
      if (error instanceof GameError) return refuse(error.code)
      throw error
    }
  }

  #create(room: string, isPublic: boolean): Game {
    const game = new Game(isPublic)
    this.#games.set(room, game)
    new GameBroadcaster(this.#io, game)
    if (isPublic) this.#roomList.follow(room, game)
    game.on('change', () => {
      if (game.players.length === 0) this.#games.delete(room)
    })
    game.on('over', (result) => this.#saveScores(game, result))
    return game
  }

  /** Each mode has its own best scores, because modes are not equally hard. */
  #saveScores(game: Game, result: RoundResult): void {
    const entries = isRace(game.mode) ? winningTime(result) : points(game)
    if (entries.length === 0) return
    try {
      entries.forEach((entry) => this.#scores.add(game.mode, entry))
      this.#io.emit('leaderboard', this.#scores.topOfEachMode(LEADERBOARD_SIZE))
    } catch (error) {
      // A full disk must not end the games in progress.
      console.error('Could not save scores', error)
    }
  }
}

/** Nobody can join during a round, so everyone still here has played it. */
const points = (game: Game): readonly ScoreEntry[] =>
  game.players.filter(({ score }) => score > 0).map(({ name, score }) => ({ name, score }))

/** Empty without a winner, or when they only won because everyone else left. */
const winningTime = ({ winner, seconds }: RoundResult): readonly ScoreEntry[] =>
  winner && seconds !== null ? [{ name: winner.name, score: seconds }] : []

const refuse = (reason: JoinRefusal) => ({ ok: false, reason }) as const
