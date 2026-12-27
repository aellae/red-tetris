import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { BOARD_WIDTH, createBoard } from '../shared/board.ts'
import { spawnPiece } from '../shared/pieces.ts'
import type { GameState, JoinReply, RoomState } from '../shared/protocol.ts'
import { App } from './App.tsx'
import { bindSocket } from './bindSocket.ts'
import { type GameSocket, createStore } from './store.ts'

/** Renders the app with a socket whose server side is played by the test. */
const renderAt = (url: string) => {
  const handlers = new Map<string, (payload?: unknown) => void>()
  const socket = {
    on: vi.fn((event: string, handler: () => void) => handlers.set(event, handler)),
    emit: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
  }
  const gameSocket = socket as unknown as GameSocket
  const store = createStore(gameSocket)
  bindSocket(gameSocket, store)
  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[url]}>
        <App />
      </MemoryRouter>
    </Provider>,
  )
  const receive = (event: string, payload?: unknown) => act(() => handlers.get(event)?.(payload))
  const answerJoin = (reply: JoinReply) =>
    act(() => socket.emit.mock.lastCall?.[2](reply))
  return { socket, receive, answerJoin, unmount: view.unmount }
}

const roomState = (state: Partial<RoomState> = {}): RoomState => ({
  players: [
    { name: 'duck', isPlaying: false },
    { name: 'pig', isPlaying: false },
  ],
  host: 'duck',
  isRunning: false,
  mode: 'classic',
  ...state,
})

const renderJoined = (url: string, state?: Partial<RoomState>) => {
  const app = renderAt(url)
  app.receive('connect')
  app.receive('room:state', roomState(state))
  app.answerJoin({ ok: true })
  return app
}

const playing: Partial<RoomState> = {
  isRunning: true,
  players: [
    { name: 'duck', isPlaying: true },
    { name: 'pig', isPlaying: true },
  ],
}

const gameState = (state: Partial<GameState> = {}): GameState => ({
  board: createBoard(),
  piece: spawnPiece('T', BOARD_WIDTH),
  nextKind: 'I',
  score: 0,
  ...state,
})

const animals = (label: string) =>
  [...screen.getByRole('img', { name: label }).querySelectorAll('img')].map(
    (image) => image.dataset.animal,
  )

describe('home page', () => {
  it('explains how to join and shows the best scores, without joining a room', () => {
    const { socket, receive, unmount } = renderAt('/')
    expect(screen.getByText('/room/player_name')).toBeInTheDocument()
    expect(socket.connect).toHaveBeenCalledOnce()
    receive('connect')
    expect(socket.emit).not.toHaveBeenCalled()

    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    receive('leaderboard', [
      { name: 'pig', score: 300 },
      { name: 'pig', score: 50 },
    ])
    const entries = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(entries).toEqual(['pig 300', 'pig 50'])

    unmount()
    expect(socket.disconnect).toHaveBeenCalledOnce()
  })
})

describe('joining', () => {
  it('joins the room named in the URL once connected', () => {
    const { socket, receive } = renderAt('/pond/duck')
    expect(screen.getByRole('status')).toHaveTextContent('Connecting…')
    expect(socket.connect).toHaveBeenCalledOnce()
    receive('connect')
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith(
      'room:join',
      { room: 'pond', player: 'duck' },
      expect.any(Function),
    )
  })

  it('explains a refusal and lets the player try again', () => {
    const { receive, answerJoin } = renderAt('/pond/duck')
    receive('connect')
    answerJoin({ ok: false, reason: 'already-running' })
    expect(screen.getByRole('alert')).toHaveTextContent('A game is running')

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    receive('room:state', roomState())
    answerJoin({ ok: true })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Players' })).toBeInTheDocument()
  })

  it('offers no retry for a name that will never be valid', () => {
    const { receive, answerJoin } = renderAt('/pond/d.ck')
    receive('connect')
    answerJoin({ ok: false, reason: 'invalid-name' })
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('goes back to connecting when the connection drops', () => {
    const { receive } = renderJoined('/pond/duck')
    receive('disconnect')
    expect(screen.getByRole('status')).toHaveTextContent('Connecting…')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('disconnects when leaving the page', () => {
    const { socket, unmount } = renderJoined('/pond/duck')
    unmount()
    expect(socket.disconnect).toHaveBeenCalledOnce()
  })
})

describe('lobby', () => {
  it('lists the players and lets the host start', () => {
    const { socket } = renderJoined('/pond/duck')
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'duck (host) (you)',
      'pig',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(socket.emit).toHaveBeenLastCalledWith('game:start', 'classic')
  })

  it('starts in the mode the host picked, and offers it again next time', () => {
    const { socket, receive } = renderJoined('/pond/duck')
    fireEvent.click(screen.getByRole('radio', { name: /Invisible/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(socket.emit).toHaveBeenLastCalledWith('game:start', 'invisible')

    receive('room:state', roomState({ isRunning: true, mode: 'invisible' }))
    expect(screen.getByText('Mode: Invisible')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()

    receive('room:state', roomState({ mode: 'invisible' }))
    expect(screen.getByRole('radio', { name: /Invisible/ })).toBeChecked()
  })

  it('makes the others wait for the host', () => {
    renderJoined('/pond/pig')
    expect(screen.getByText('Waiting for duck to start')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows the result until the next round starts', () => {
    const { receive } = renderJoined('/pond/duck', { isRunning: true })
    receive('room:state', roomState())
    receive('game:over', { winner: 'pig' })
    expect(screen.getByText('pig wins!')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument()

    receive('room:state', roomState({ isRunning: true }))
    expect(screen.queryByText('pig wins!')).not.toBeInTheDocument()
  })

  it('shows the best scores between rounds only', () => {
    const { receive } = renderJoined('/pond/duck')
    receive('leaderboard', [{ name: 'pig', score: 300 }])
    expect(screen.getByRole('list', { name: 'Best scores' })).toBeInTheDocument()
    receive('room:state', roomState({ isRunning: true }))
    expect(screen.queryByRole('list', { name: 'Best scores' })).not.toBeInTheDocument()
  })

  it('has no winner to announce after a solo game or a draw', () => {
    const { receive } = renderJoined('/pond/duck')
    receive('game:over', { winner: null })
    expect(screen.getByText('Game over')).toBeInTheDocument()
  })
})

describe('playing', () => {
  const renderPlaying = () => {
    const app = renderJoined('/pond/duck', playing)
    app.receive('game:state', gameState())
    app.socket.emit.mockClear()
    return app
  }

  it('draws the falling piece and the next one', () => {
    renderPlaying()
    expect(animals('Your board')).toEqual(['T'])
    expect(animals('Next piece')).toEqual(['I'])
  })

  it("shows the player's score", () => {
    const { receive } = renderPlaying()
    receive('game:state', gameState({ score: 1234 }))
    expect(screen.getByLabelText('Score')).toHaveTextContent('1234')
  })

  it.each([
    ['ArrowLeft', 'left'],
    ['ArrowRight', 'right'],
    ['ArrowUp', 'rotate'],
    ['ArrowDown', 'softDrop'],
    ['Space', 'hardDrop'],
  ])('sends %s as %s and stops the page from scrolling', (code, input) => {
    const { socket } = renderPlaying()
    // fireEvent returns false when the default action was prevented.
    expect(fireEvent.keyDown(window, { code })).toBe(false)
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith('game:input', input)
  })

  it('repeats movement while a key is held, but not drops or turns', () => {
    const { socket } = renderPlaying()
    for (const code of ['ArrowLeft', 'Space', 'ArrowUp']) {
      fireEvent.keyDown(window, { code, repeat: true })
    }
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith('game:input', 'left')
  })

  it('leaves other keys and browser shortcuts alone', () => {
    const { socket } = renderPlaying()
    expect(fireEvent.keyDown(window, { code: 'KeyA' })).toBe(true)
    expect(fireEvent.keyDown(window, { code: 'ArrowLeft', metaKey: true })).toBe(true)
    expect(socket.emit).not.toHaveBeenCalled()
  })

  it('stops listening to keys and says so once the player is out', () => {
    const { socket, receive } = renderPlaying()
    receive('room:state', roomState({ isRunning: true }))
    receive('game:state', gameState({ piece: null, nextKind: null }))
    expect(screen.getByText(/You’re out/)).toBeInTheDocument()
    expect(fireEvent.keyDown(window, { code: 'Space' })).toBe(true)
    expect(socket.emit).not.toHaveBeenCalled()
  })
})

describe('opponents', () => {
  const flat = Array<number>(10).fill(0)

  it('shows each name and spectrum, and follows updates', () => {
    const { receive } = renderJoined('/pond/duck', playing)
    receive('game:spectrums', [{ name: 'pig', spectrum: flat, score: 0 }])
    receive('game:spectrums', [{ name: 'pig', spectrum: [20, 5, ...flat.slice(2)], score: 340 }])
    const spectrum = screen.getByRole('img', { name: /^pig: column heights 20, 5, 0/ })
    const heights = [...spectrum.children].map((column) => (column as HTMLElement).style.height)
    expect(heights.slice(0, 3)).toEqual(['100%', '25%', '0%'])
    expect(screen.getByText('340 points')).toBeInTheDocument()
  })

  it('marks opponents who are out, until the round ends', () => {
    const { receive } = renderJoined('/pond/duck')
    receive('game:spectrums', [
      { name: 'pig', spectrum: flat, score: 0 },
      { name: 'cat', spectrum: flat, score: 0 },
    ])
    const players = [
      { name: 'duck', isPlaying: true },
      { name: 'pig', isPlaying: false },
      { name: 'cat', isPlaying: true },
    ]
    receive('room:state', roomState({ isRunning: true, players }))
    expect(screen.getByText('pig (out)')).toBeInTheDocument()
    expect(screen.queryByText('cat (out)')).not.toBeInTheDocument()
    receive('room:state', roomState({ players }))
    expect(screen.queryByText('pig (out)')).not.toBeInTheDocument()
  })

  it('shows nothing when playing alone', () => {
    const { receive } = renderJoined('/pond/duck')
    receive('game:spectrums', [])
    expect(screen.queryByRole('list', { name: 'Opponents' })).not.toBeInTheDocument()
  })
})
