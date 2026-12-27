import type { AddressInfo } from 'node:net'
import { type Socket, io as connect } from 'socket.io-client'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import type {
  ClientToServerEvents,
  GameMode,
  GameState,
  JoinReply,
  Leaderboards,
  OpponentSpectrum,
  OpponentTower,
  RoomState,
  RoomSummary,
  ServerToClientEvents,
  TowerState,
} from '../shared/protocol.ts'
import { MAX_PLAYERS } from './Game.ts'
import { INPUTS_PER_SECOND, JOINS_PER_SECOND, type Lobby, MAX_ROOMS } from './Lobby.ts'
import type { ScoreStore } from './ScoreStore.ts'
import { startServer } from './server.ts'
import { Tower } from './Tower.ts'

let port: number
let lobby: Lobby
let scores: ScoreStore

beforeEach(async () => {
  const server = await startServer({ port: 0, clientDir: '/unused', dbPath: ':memory:' })
  port = (server.http.address() as AddressInfo).port
  lobby = server.lobby
  scores = server.scores
  return server.stop
})

/**
 * A real socket that remembers the last message of each kind. It uses WebSocket only, like the
 * page. Starting over HTTP takes several connections per client, and when many clients start at
 * once the operating system resets some of them.
 */
const newClient = () => {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = connect(
    `http://localhost:${port}`,
    { forceNew: true, transports: ['websocket'] },
  )
  onTestFinished(() => void socket.close())
  const seen: {
    room?: RoomState
    game?: GameState
    spectrums?: readonly OpponentSpectrum[]
    winner?: string | null
    tower?: TowerState | null
    opponentTowers?: readonly OpponentTower[]
    leaderboards?: Leaderboards
    rooms?: readonly RoomSummary[]
    roomLists: number
    gameStates: number
  } = { gameStates: 0, roomLists: 0 }
  socket.on('room:state', (state) => (seen.room = state))
  socket.on('game:state', (state) => {
    seen.game = state
    seen.gameStates++
  })
  socket.on('game:spectrums', (spectrums) => (seen.spectrums = spectrums))
  socket.on('game:over', ({ winner }) => (seen.winner = winner))
  socket.on('tower:state', (state) => (seen.tower = state))
  socket.on('tower:opponents', (towers) => (seen.opponentTowers = towers))
  socket.on('leaderboard', (leaderboards) => (seen.leaderboards = leaderboards))
  socket.on('rooms', (rooms) => {
    seen.rooms = rooms
    seen.roomLists++
  })
  // Lets tests send what the types forbid, as a hostile client would.
  const sendRaw = (event: string, ...args: unknown[]) =>
    (socket as unknown as Socket).emit(event, ...args)
  const join = (request: unknown) =>
    (socket as unknown as Socket).emitWithAck('room:join', request) as Promise<JoinReply>
  return { socket, seen, sendRaw, join }
}

const joined = async (room: string, player: string, isPublic = false) => {
  const client = newClient()
  expect(await client.join({ room, player, isPublic })).toEqual({ ok: true })
  return client
}

/** Different sockets race each other, so nobody plays before everyone knows the round is on. */
const start = async (mode: GameMode, ...clients: ReturnType<typeof newClient>[]) => {
  clients[0]!.socket.emit('game:start', mode)
  await vi.waitFor(() => clients.forEach(({ seen }) => expect(seen.room?.isRunning).toBe(true)))
}

it('rejects when the port is already in use', async () => {
  await expect(startServer({ port, clientDir: '/unused', dbPath: ':memory:' })).rejects.toThrow('EADDRINUSE')
})

it('stops during a round: players are disconnected, and the port and scores are closed', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  onTestFinished(() => log.mockRestore())
  const server = await startServer({ port: 0, clientDir: '/unused', dbPath: ':memory:' })
  const testPort = port
  port = (server.http.address() as AddressInfo).port
  onTestFinished(() => void (port = testPort))
  const duck = await joined('pond', 'duck')
  const pig = await joined('pond', 'pig')
  await start('classic', duck, pig)

  await server.stop()
  await vi.waitFor(() => expect([duck, pig].map(({ socket }) => socket.connected)).toEqual([false, false]))
  expect(server.lobby.rooms).toEqual([])
  expect(server.http.listening).toBe(false)
  expect(() => server.scores.top('classic', 1)).toThrow('not open')
  expect(log).not.toHaveBeenCalled()
})

describe('joining', () => {
  it('tells everyone in the room who is there and who is host', async () => {
    const duck = await joined('pond', 'duck')
    await joined('pond', 'pig')
    await vi.waitFor(() =>
      expect(duck.seen.room).toEqual({
        players: [
          { name: 'duck', isPlaying: false },
          { name: 'pig', isPlaying: false },
        ],
        host: 'duck',
        isRunning: false,
        mode: 'classic',
        isPublic: false,
      }),
    )
  })

  it('refuses a taken name, a second room and a running game', async () => {
    const duck = await joined('pond', 'duck')
    expect(await newClient().join({ room: 'pond', player: 'duck' })).toEqual({
      ok: false,
      reason: 'name-taken',
    })
    expect(await duck.join({ room: 'farm', player: 'duck' })).toEqual({
      ok: false,
      reason: 'already-joined',
    })
    duck.socket.emit('game:start', 'classic')
    await vi.waitFor(() => expect(duck.seen.room?.isRunning).toBe(true))
    expect(await newClient().join({ room: 'pond', player: 'cat' })).toEqual({
      ok: false,
      reason: 'already-running',
    })
  })

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['a missing name', { room: 'pond' }],
    ['a name that is not text', { room: 'pond', player: 7 }],
    ['an empty name', { room: 'pond', player: '' }],
    ['a name that is too long', { room: 'pond', player: 'a'.repeat(17) }],
    ['forbidden characters', { room: 'pond', player: '<b>' }],
    ['a reserved room', { room: 'assets', player: 'duck' }],
    ['a reserved room in other letters', { room: 'Assets', player: 'duck' }],
  ])('refuses %s', async (_case, request) => {
    expect(await newClient().join(request)).toEqual({ ok: false, reason: 'invalid-name' })
    expect(lobby.rooms).toEqual([])
  })

  it('refuses a player too many', async () => {
    for (let i = 0; i < MAX_PLAYERS; i++) await joined('pond', `duck${i}`)
    expect(await newClient().join({ room: 'pond', player: 'pig' })).toEqual({
      ok: false,
      reason: 'room-full',
    })
  })

  it('refuses a room too many, but still lets players into existing ones', async () => {
    await Promise.all(Array.from({ length: MAX_ROOMS }, (_, i) => joined(`pond${i}`, 'duck')))
    const pig = newClient()
    expect(await pig.join({ room: 'farm', player: 'pig' })).toEqual({
      ok: false,
      reason: 'server-full',
    })
    expect(await pig.join({ room: 'pond0', player: 'pig' })).toEqual({ ok: true })
  })

  it('ignores a flood of requests, then answers again', async () => {
    const duck = newClient()
    let answers = 0
    const ask = (request: unknown) => duck.sendRaw('room:join', request, () => answers++)
    for (let i = 0; i < 1000; i++) ask({})
    await vi.waitFor(() => expect(answers).toBeGreaterThanOrEqual(JOINS_PER_SECOND))
    // The allowance comes back with time, so ask until one is answered.
    await vi.waitFor(() => {
      ask({ room: 'pond', player: 'duck' })
      expect(lobby.rooms).toEqual(['pond'])
    })
    expect(answers).toBeLessThan(JOINS_PER_SECOND * 5)
  })

  it('passes the host role on, and deletes the room when it is empty', async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    duck.socket.close()
    await vi.waitFor(() => expect(pig.seen.room?.host).toBe('pig'))
    pig.socket.close()
    await vi.waitFor(() => expect(lobby.rooms).toEqual([]))
  })
})

describe('public rooms', () => {
  const pond = { name: 'pond', players: 1, isRunning: false, isFull: false }

  it('are listed for visitors, who follow every change', async () => {
    const visitor = newClient()
    await vi.waitFor(() => expect(visitor.seen.rooms).toEqual([]))
    const duck = await joined('pond', 'duck', true)
    await vi.waitFor(() => expect(visitor.seen.rooms).toEqual([pond]))
    expect(duck.seen.room?.isPublic).toBe(true)

    const pig = await joined('pond', 'pig')
    await vi.waitFor(() => expect(visitor.seen.rooms).toEqual([{ ...pond, players: 2 }]))
    await start('classic', duck, pig)
    await vi.waitFor(() => expect(visitor.seen.rooms?.[0]?.isRunning).toBe(true))
    pig.socket.close()
    await vi.waitFor(() => expect(visitor.seen.rooms).toEqual([pond]))
    duck.socket.close()
    await vi.waitFor(() => expect(visitor.seen.rooms).toEqual([]))
  })

  it('are sent on connecting, and marked when full', async () => {
    for (let i = 0; i < MAX_PLAYERS; i++) await joined('pond', `duck${i}`, true)
    const visitor = newClient()
    await vi.waitFor(() =>
      expect(visitor.seen.rooms).toEqual([{ ...pond, players: MAX_PLAYERS, isFull: true }]),
    )
  })

  it('leave out private rooms, whatever later players ask for', async () => {
    await joined('pond', 'duck')
    const pig = await joined('pond', 'pig', true)
    expect(pig.seen.room?.isPublic).toBe(false)
    await newClient().join({ room: 'farm', player: 'cow', isPublic: 'yes' })
    const visitor = newClient()
    await vi.waitFor(() => expect(visitor.seen.rooms).toEqual([]))
  })

  it('are not sent to players in a room, or for every move', async () => {
    const visitor = newClient()
    const duck = await joined('pond', 'duck', true)
    await start('classic', duck)
    await vi.waitFor(() => expect(visitor.seen.rooms?.[0]?.isRunning).toBe(true))
    const { roomLists } = visitor.seen
    duck.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(duck.seen.game?.score).toBeGreaterThan(0))
    // The reply proves that anything sent before it has arrived.
    await visitor.join({})
    expect(visitor.seen.roomLists).toBe(roomLists)
    // The last list duck got is from the moment of joining, so it never heard of the round.
    expect(duck.seen.rooms?.[0]?.isRunning).toBe(false)
  })
})

describe('playing', () => {
  it('lets only the host start', async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    pig.socket.emit('game:start', 'classic')
    // Any reply proves the server has already handled the message before it.
    await pig.join({})
    expect(pig.seen.room?.isRunning).toBe(false)
    duck.socket.emit('game:start', 'classic')
    await vi.waitFor(() => expect(pig.seen.room?.isRunning).toBe(true))
  })

  it("sends a player's field to them alone, and its spectrum to opponents", async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    duck.socket.emit('game:start', 'classic')
    await vi.waitFor(() => expect(pig.seen.game?.piece).toBeTruthy())
    const before = pig.seen.game!.board

    duck.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() =>
      expect(Math.max(...pig.seen.spectrums![0]!.spectrum)).toBeGreaterThan(0),
    )
    expect(pig.seen.spectrums).toHaveLength(1)
    expect(pig.seen.spectrums![0]!.name).toBe('duck')
    expect(pig.seen.game!.board).toEqual(before)
  })

  it('keeps rooms apart', async () => {
    const duck = await joined('pond', 'duck')
    const cow = await joined('farm', 'cow')
    duck.socket.emit('game:start', 'classic')
    await vi.waitFor(() => expect(duck.seen.room?.isRunning).toBe(true))
    await cow.join({})
    expect(cow.seen.room?.isRunning).toBe(false)
  })

  it('announces the winner, then lets the host start again', async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    await start('classic', duck, pig)
    // No round survives 60 pieces dropped down the middle.
    for (let i = 0; i < 60; i++) pig.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(duck.seen.winner).toBe('duck'))
    expect(pig.seen.winner).toBe('duck')
    expect(duck.seen.room?.isRunning).toBe(false)
    duck.socket.emit('game:start', 'classic')
    await vi.waitFor(() => expect(pig.seen.room?.isRunning).toBe(true))
  })

  it('drops a flood of inputs, then listens again', async () => {
    const duck = await joined('pond', 'duck')
    await start('classic', duck)
    const before = duck.seen.gameStates
    for (let i = 0; i < 5000; i++) duck.socket.emit('game:input', i % 2 ? 'left' : 'right')
    await duck.join({})
    // Some tokens come back while the flood is handled, so the number is not exact.
    expect(duck.seen.gameStates - before).toBeLessThan(INPUTS_PER_SECOND * 5)

    await vi.waitFor(() => {
      duck.socket.emit('game:input', 'hardDrop')
      expect(duck.seen.game!.score).toBeGreaterThan(0)
    })
  })

  it('keeps the other rooms going when one round fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => log.mockRestore())
    const duck = await joined('pond', 'duck')
    const cow = await joined('farm', 'cow')
    await start('classic', cow)
    const tick = vi.spyOn(Tower.prototype, 'tick').mockImplementation(() => {
      throw new Error('physics')
    })
    onTestFinished(() => tick.mockRestore())
    duck.socket.emit('game:start', 'towers')
    await vi.waitFor(() => expect(duck.seen.winner).toBeNull())
    expect(duck.seen.room?.isRunning).toBe(false)

    cow.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(cow.seen.game?.score).toBeGreaterThan(0))
    expect(cow.seen.room?.isRunning).toBe(true)
  })

  it('survives messages that make no sense', async () => {
    const duck = await joined('pond', 'duck')
    duck.socket.emit('game:start', 'classic')
    await vi.waitFor(() => expect(duck.seen.game?.piece).toBeTruthy())
    const { x } = duck.seen.game!.piece!
    duck.sendRaw('game:input', 'explode')
    duck.sendRaw('game:input', { toString: 1 })
    duck.sendRaw('game:input')
    duck.sendRaw('game:start', 'cheating')
    duck.sendRaw('room:join', { room: 'pond', player: 'x' }, 'not a function')
    duck.socket.emit('game:input', 'left')
    await vi.waitFor(() => expect(duck.seen.game!.piece!.x).toBe(x - 1))
  })
})

describe('leaderboard', () => {
  const dropMany = (client: ReturnType<typeof newClient>) => {
    for (let i = 0; i < 60; i++) client.socket.emit('game:input', 'hardDrop')
  }

  it('is sent on connecting, before joining a room', async () => {
    scores.add('gravity', { name: 'cow', score: 70 })
    const visitor = newClient()
    await vi.waitFor(() =>
      expect(visitor.seen.leaderboards).toEqual({
        classic: [],
        invisible: [],
        gravity: [{ name: 'cow', score: 70 }],
        towers: [],
      }),
    )
  })

  it('saves the scores of a finished round and tells everyone', async () => {
    const visitor = newClient()
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    await start('classic', duck, pig)
    duck.socket.emit('game:input', 'softDrop')
    await vi.waitFor(() => expect(duck.seen.game?.score).toBe(1))
    dropMany(pig)
    await vi.waitFor(() => expect(visitor.seen.leaderboards?.classic).toHaveLength(2))
    expect(visitor.seen.leaderboards?.classic).toEqual([
      { name: 'pig', score: pig.seen.game!.score },
      { name: 'duck', score: 1 },
    ])
  })

  it('leaves out players who left, and scores of zero', async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    await start('classic', duck, pig)
    pig.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(pig.seen.game?.score).toBeGreaterThan(0))
    pig.socket.close()
    await vi.waitFor(() => expect(duck.seen.winner).toBe('duck'))
    expect(scores.top('classic', 10)).toEqual([])
  })

  it('lets visitors in and play when reading fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => log.mockRestore())
    vi.spyOn(scores, 'topOfEachMode').mockImplementation(() => {
      throw new Error('disk error')
    })
    const duck = await joined('pond', 'duck')
    await start('classic', duck)
    expect(duck.seen.leaderboards).toBeUndefined()
    expect(log).toHaveBeenCalledOnce()
  })

  it('does not stop the game when saving fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => log.mockRestore())
    const duck = await joined('pond', 'duck')
    vi.spyOn(scores, 'add').mockImplementation(() => {
      throw new Error('disk full')
    })
    duck.socket.emit('game:start', 'classic')
    dropMany(duck)
    await vi.waitFor(() => expect(duck.seen.winner).toBeNull())
    duck.socket.emit('game:start', 'classic')
    await vi.waitFor(() => expect(duck.seen.room?.isRunning).toBe(true))
    expect(log).toHaveBeenCalledOnce()
  })
})

describe('modes', () => {
  const blocksSeen = ({ seen }: ReturnType<typeof newClient>) =>
    seen.game!.board.flat().filter((cell) => cell?.type === 'block').length

  it('starts nothing in an unknown mode', async () => {
    const duck = await joined('pond', 'duck')
    duck.sendRaw('game:start', 'cheating')
    duck.sendRaw('game:start')
    await duck.join({})
    expect(duck.seen.room?.isRunning).toBe(false)
  })

  it('tells everyone the mode', async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    duck.socket.emit('game:start', 'gravity')
    await vi.waitFor(() => expect(pig.seen.room).toMatchObject({ isRunning: true, mode: 'gravity' }))
  })

  it('never sends landed pieces in invisible mode until the player is out', async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    await start('invisible', duck, pig)
    duck.socket.emit('game:input', 'hardDrop')
    pig.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(pig.seen.game?.score).toBeGreaterThan(0))
    await vi.waitFor(() => expect(duck.seen.game?.score).toBeGreaterThan(0))
    expect(blocksSeen(pig)).toBe(0)
    // Opponents still see the spectrum, as in every mode.
    await vi.waitFor(() =>
      expect(Math.max(...duck.seen.spectrums![0]!.spectrum)).toBeGreaterThan(0),
    )

    for (let i = 0; i < 60; i++) pig.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(duck.seen.winner).toBe('duck'))
    expect(blocksSeen(pig)).toBeGreaterThan(4)
    expect(blocksSeen(duck)).toBe(4)
  })

  it('saves scores under the mode they were made in', async () => {
    const duck = await joined('pond', 'duck')
    duck.socket.emit('game:start', 'gravity')
    for (let i = 0; i < 60; i++) duck.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(duck.seen.winner).toBeNull())
    expect(scores.topOfEachMode(10)).toEqual({
      classic: [],
      invisible: [],
      gravity: [{ name: 'duck', score: duck.seen.game!.score }],
      towers: [],
    })
  })

  it("saves the winner's time in towers mode, and not the points of an earlier round", async () => {
    const duck = await joined('pond', 'duck')
    await start('classic', duck)
    for (let i = 0; i < 60; i++) duck.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(duck.seen.leaderboards?.classic).toHaveLength(1))

    const hasHeld = vi.spyOn(Tower.prototype, 'hasHeld', 'get').mockReturnValue(true)
    onTestFinished(() => hasHeld.mockRestore())
    duck.socket.emit('game:start', 'towers')
    // One tick of the physics.
    await vi.waitFor(() =>
      expect(duck.seen.leaderboards?.towers).toEqual([{ name: 'duck', score: 0.05 }]),
    )
  })

  it('sends towers instead of fields in towers mode, and only the height of opponents', async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    await start('towers', duck, pig)
    for (let i = 0; i < 8; i++) pig.socket.emit('game:input', 'right')
    pig.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(duck.seen.opponentTowers?.[0]?.height).toBeGreaterThan(0))
    expect(duck.seen.opponentTowers).toEqual([
      { name: 'pig', height: expect.any(Number), isHolding: false },
    ])
    expect(pig.seen.tower!.pieces.length).toBeGreaterThan(1)
    expect(duck.seen.tower!.pieces).toHaveLength(1)
    expect(duck.seen.room?.players.every(({ isPlaying }) => isPlaying)).toBe(true)

    pig.socket.close()
    await vi.waitFor(() => expect(duck.seen.winner).toBe('duck'))
    // Winning because everyone left is not a time.
    expect(scores.top('towers', 10)).toEqual([])
    const cow = await joined('pond', 'cow')
    await vi.waitFor(() => expect(cow.seen.tower).toBeNull())
  })
})
