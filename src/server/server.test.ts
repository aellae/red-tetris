import type { AddressInfo } from 'node:net'
import { type Socket, io as connect } from 'socket.io-client'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import type {
  ClientToServerEvents,
  GameState,
  JoinReply,
  OpponentSpectrum,
  RoomState,
  ServerToClientEvents,
} from '../shared/protocol.ts'
import type { Lobby } from './Lobby.ts'
import { startServer } from './server.ts'

let port: number
let lobby: Lobby

beforeEach(async () => {
  const server = await startServer(0, '/unused')
  port = (server.http.address() as AddressInfo).port
  lobby = server.lobby
  return async () => {
    await server.io.close()
  }
})

/** A real socket that remembers the last message of each kind. */
const newClient = () => {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = connect(
    `http://localhost:${port}`,
    { forceNew: true },
  )
  onTestFinished(() => void socket.close())
  const seen: {
    room?: RoomState
    game?: GameState
    spectrums?: readonly OpponentSpectrum[]
    winner?: string | null
    gameStates: number
  } = { gameStates: 0 }
  socket.on('room:state', (state) => (seen.room = state))
  socket.on('game:state', (state) => {
    seen.game = state
    seen.gameStates++
  })
  socket.on('game:spectrums', (spectrums) => (seen.spectrums = spectrums))
  socket.on('game:over', ({ winner }) => (seen.winner = winner))
  // Lets tests send what the types forbid, as a hostile client would.
  const sendRaw = (event: string, ...args: unknown[]) =>
    (socket as unknown as Socket).emit(event, ...args)
  const join = (request: unknown) =>
    (socket as unknown as Socket).emitWithAck('room:join', request) as Promise<JoinReply>
  return { socket, seen, sendRaw, join }
}

const joined = async (room: string, player: string) => {
  const client = newClient()
  expect(await client.join({ room, player })).toEqual({ ok: true })
  return client
}

it('rejects when the port is already in use', async () => {
  await expect(startServer(port, '/unused')).rejects.toThrow('EADDRINUSE')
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
    duck.socket.emit('game:start')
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
  ])('refuses %s', async (_case, request) => {
    expect(await newClient().join(request)).toEqual({ ok: false, reason: 'invalid-name' })
    expect(lobby.rooms).toEqual([])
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

describe('playing', () => {
  it('lets only the host start', async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    pig.socket.emit('game:start')
    // Any reply proves the server has already handled the message before it.
    await pig.join({})
    expect(pig.seen.room?.isRunning).toBe(false)
    duck.socket.emit('game:start')
    await vi.waitFor(() => expect(pig.seen.room?.isRunning).toBe(true))
  })

  it("sends a player's field to them alone, and its spectrum to opponents", async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    duck.socket.emit('game:start')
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
    duck.socket.emit('game:start')
    await vi.waitFor(() => expect(duck.seen.room?.isRunning).toBe(true))
    await cow.join({})
    expect(cow.seen.room?.isRunning).toBe(false)
  })

  it('announces the winner, then lets the host start again', async () => {
    const duck = await joined('pond', 'duck')
    const pig = await joined('pond', 'pig')
    duck.socket.emit('game:start')
    // No round survives 60 pieces dropped down the middle.
    for (let i = 0; i < 60; i++) pig.socket.emit('game:input', 'hardDrop')
    await vi.waitFor(() => expect(duck.seen.winner).toBe('duck'))
    expect(pig.seen.winner).toBe('duck')
    expect(duck.seen.room?.isRunning).toBe(false)
    duck.socket.emit('game:start')
    await vi.waitFor(() => expect(pig.seen.room?.isRunning).toBe(true))
  })

  it('survives messages that make no sense', async () => {
    const duck = await joined('pond', 'duck')
    duck.socket.emit('game:start')
    await vi.waitFor(() => expect(duck.seen.game?.piece).toBeTruthy())
    const { x } = duck.seen.game!.piece!
    duck.sendRaw('game:input', 'explode')
    duck.sendRaw('game:input', { toString: 1 })
    duck.sendRaw('game:input')
    duck.sendRaw('room:join', { room: 'pond', player: 'x' }, 'not a function')
    duck.socket.emit('game:input', 'left')
    await vi.waitFor(() => expect(duck.seen.game!.piece!.x).toBe(x - 1))
  })
})
