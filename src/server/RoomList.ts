import type { RoomSummary } from '../shared/protocol.ts'
import { type Game, MAX_PLAYERS } from './Game.ts'
import type { GameServer } from './GameBroadcaster.ts'

/** The socket.io group of everyone who is connected but not in a room. */
const VISITORS = 'visitors'

type Visitor = Readonly<{
  id: string
  join: (group: string) => unknown
  leave: (group: string) => unknown
}>

/** The public rooms, kept up to date for the visitors of the home page. */
export class RoomList {
  readonly #io: GameServer
  readonly #rooms = new Map<string, RoomSummary>()

  constructor(io: GameServer) {
    this.#io = io
  }

  /** From now on this visitor hears about every change. */
  show(visitor: Visitor): void {
    void visitor.join(VISITORS)
    this.#io.to(visitor.id).emit('rooms', this.#summaries)
  }

  hide(visitor: Visitor): void {
    void visitor.leave(VISITORS)
  }

  /** Lists a game until its last player leaves. Private games are never passed to this. */
  follow(name: string, game: Game): void {
    game.on('change', () => this.#update(name, game))
  }

  get #summaries(): readonly RoomSummary[] {
    return [...this.#rooms.values()]
  }

  /** A game changes with every move, but visitors only hear about what the list shows. */
  #update(name: string, { players, isRunning }: Game): void {
    const last = this.#rooms.get(name)
    if (last?.players === players.length && last.isRunning === isRunning) return
    if (players.length === 0) this.#rooms.delete(name)
    else {
      const isFull = players.length >= MAX_PLAYERS
      this.#rooms.set(name, { name, players: players.length, isRunning, isFull })
    }
    this.#io.to(VISITORS).emit('rooms', this.#summaries)
  }
}
