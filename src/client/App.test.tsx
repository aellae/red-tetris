import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { BOARD_WIDTH, createBoard } from '../shared/board.ts'
import { spawnPiece } from '../shared/pieces.ts'
import type { GameState, JoinReply, Leaderboards, RoomState, TowerState } from '../shared/protocol.ts'
import { App } from './App.tsx'
import { bindSocket } from './bindSocket.ts'
import { KEY_TIMING, TOUCH_TIMING } from './holds.ts'
import { RETRY_MS } from './Room.tsx'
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
  isPublic: false,
  ...state,
})

const renderJoined = (url: string, state?: Partial<RoomState>) => {
  const app = renderAt(url)
  app.receive('connect')
  app.receive('room:state', roomState(state))
  app.answerJoin({ ok: true })
  return app
}

const leaderboards = (some: Partial<Leaderboards>): Leaderboards => ({
  classic: [],
  invisible: [],
  gravity: [],
  towers: [],
  ...some,
})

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
    expect(screen.getByText(/No scores yet/)).toBeInTheDocument()
    const classic = [
      { name: 'pig', score: 300 },
      { name: 'pig', score: 50 },
    ]
    receive('leaderboard', leaderboards({ classic }))
    const entries = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(entries).toEqual(['pig 300', 'pig 50'])
    expect(screen.queryByText(/No scores yet/)).not.toBeInTheDocument()

    unmount()
    expect(socket.disconnect).toHaveBeenCalledOnce()
  })

  it('shows the best scores of the chosen mode, as times for towers', () => {
    const { receive } = renderAt('/')
    receive(
      'leaderboard',
      leaderboards({
        classic: [{ name: 'pig', score: 300 }],
        towers: [{ name: 'cow', score: 42.5 }],
      }),
    )
    const choose = (mode: string) => fireEvent.click(screen.getByRole('radio', { name: mode }))
    expect(screen.getByRole('radio', { name: 'Classic' })).toBeChecked()
    choose('Towers')
    expect(screen.getByRole('listitem')).toHaveTextContent('cow 42.5 s')
    choose('Heavy gravity')
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
    expect(screen.getByText(/No scores yet/)).toBeInTheDocument()
  })

  const fillIn = (room: string, player: string) => {
    fireEvent.change(screen.getByLabelText('Room'), { target: { value: room } })
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: player } })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
  }

  it.each([
    ['pond', 'duck'],
    ['étang', 'a-b_9'],
  ])('joins %s as %s through the form', (room, player) => {
    const { socket, receive } = renderAt('/')
    fillIn(room, player)
    expect(screen.getByRole('heading', { name: room })).toBeInTheDocument()
    receive('connect')
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith(
      'room:join',
      { room, player, isPublic: false },
      expect.any(Function),
    )
  })

  it.each([
    ['', 'duck', 'Room', 'Enter a room.'],
    ['pond', '', 'Your name', 'Enter your name.'],
    ['pond', 'd.ck', 'Your name', /1 to 16 letters/],
    ['a/b', 'duck', 'Room', /1 to 16 letters/],
    ['pond', 'a'.repeat(17), 'Your name', /1 to 16 letters/],
  ])('refuses room "%s" with name "%s" until it is corrected', (room, player, label, error) => {
    renderAt('/')
    fillIn(room, player)
    const input = screen.getByLabelText(label)
    expect(input).toHaveFocus()
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription(error)

    fireEvent.change(input, { target: { value: 'fine' } })
    expect(input).toBeValid()
    expect(input).not.toHaveAccessibleDescription()
  })

  it('remembers the name for the next visit, selected so that typing replaces it', () => {
    const first = renderAt('/')
    fillIn('pond', 'duck')
    first.unmount()

    renderAt('/?room=lake')
    const name = screen.getByLabelText<HTMLInputElement>('Your name')
    expect(name).toHaveValue('duck')
    expect(name).toHaveFocus()
    expect([name.selectionStart, name.selectionEnd]).toEqual([0, 4])
  })

  it('still joins when the browser blocks storage', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    const spies = [
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked),
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked),
    ]
    onTestFinished(() => spies.forEach((spy) => spy.mockRestore()))
    renderAt('/')
    fillIn('pond', 'duck')
    expect(screen.getByRole('heading', { name: 'pond' })).toBeInTheDocument()
  })

  it('shows every error at once, and starts at the first', () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(screen.getByText('Enter a room.')).toBeInTheDocument()
    expect(screen.getByText('Enter your name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Room')).toHaveFocus()
  })

  it('asks for a public room when the player picks that', () => {
    const { socket, receive } = renderAt('/')
    expect(screen.getByRole('radio', { name: /Private/ })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: /Public/ }))
    fillIn('pond', 'duck')
    receive('connect')
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith(
      'room:join',
      { room: 'pond', player: 'duck', isPublic: true },
      expect.any(Function),
    )
  })

  it.each(['/?room=%C3%A9tang', '/%C3%A9tang'])('fills in the room from %s, and asks for the name', (url) => {
    renderAt(url)
    expect(screen.getByLabelText('Room')).toHaveValue('étang')
    expect(screen.getByLabelText('Your name')).toHaveFocus()
  })

  describe('public rooms', () => {
    const summary = { name: 'pond', players: 1, isRunning: false, isFull: false }

    it('lists them, and offers only those that can be joined', () => {
      const { receive } = renderAt('/')
      expect(screen.getByText('None open right now.')).toBeInTheDocument()
      receive('rooms', [
        summary,
        { ...summary, name: 'farm', players: 3 },
        { ...summary, name: 'barn', isRunning: true },
        { ...summary, name: 'nest', players: 8, isFull: true },
      ])
      const list = within(screen.getByRole('list', { name: 'Public rooms' }))
      expect(list.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        'pond 1 playerJoin',
        'farm 3 playersJoin',
        'barn Game runningJoin',
        'nest FullJoin',
      ])
      const isEnabled = list.getAllByRole('button').map((b) => !(b as HTMLButtonElement).disabled)
      expect(isEnabled).toEqual([true, true, false, false])

      receive('disconnect')
      expect(screen.queryByRole('list', { name: 'Public rooms' })).not.toBeInTheDocument()
    })

    it('asks for a name first, then joins', () => {
      const { receive } = renderAt('/')
      receive('rooms', [summary])
      const join = () => fireEvent.click(screen.getByRole('button', { name: 'Join pond' }))
      join()
      const name = screen.getByLabelText('Your name')
      expect(name).toHaveFocus()
      expect(name).toHaveAccessibleDescription('Enter your name.')
      expect(screen.getByLabelText('Room')).toHaveValue('pond')

      fireEvent.change(name, { target: { value: 'duck' } })
      join()
      expect(screen.getByRole('heading', { name: 'pond' })).toBeInTheDocument()
    })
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
      { room: 'pond', player: 'duck', isPublic: false },
      expect.any(Function),
    )
  })

  it('explains a refusal and lets the player try again', () => {
    const { receive, answerJoin } = renderAt('/pond/duck')
    receive('connect')
    answerJoin({ ok: false, reason: 'room-full' })
    expect(screen.getByRole('alert')).toHaveTextContent('This room is full')

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    receive('room:state', roomState())
    answerJoin({ ok: true })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Players' })).toBeInTheDocument()
  })

  const joins = (socket: ReturnType<typeof renderAt>['socket']) =>
    socket.emit.mock.calls.filter(([event]) => event === 'room:join').length

  const useFakeTime = () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
  }

  it('joins by itself when the running game ends, asking again only after an answer', () => {
    useFakeTime()
    const { socket, receive, answerJoin } = renderAt('/pond/duck')
    receive('connect')
    answerJoin({ ok: false, reason: 'already-running' })
    expect(screen.getByRole('alert')).toHaveTextContent('A game is running')
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(RETRY_MS * 3))
    expect(joins(socket)).toBe(2)
    answerJoin({ ok: false, reason: 'already-running' })
    act(() => vi.advanceTimersByTime(RETRY_MS))
    expect(joins(socket)).toBe(3)

    receive('room:state', roomState())
    answerJoin({ ok: true })
    act(() => vi.advanceTimersByTime(RETRY_MS * 3))
    expect(joins(socket)).toBe(3)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('stops asking when the player leaves', () => {
    useFakeTime()
    const { socket, receive, answerJoin, unmount } = renderAt('/pond/duck')
    receive('connect')
    answerJoin({ ok: false, reason: 'already-running' })
    unmount()
    vi.advanceTimersByTime(RETRY_MS * 3)
    expect(joins(socket)).toBe(1)
  })

  it('waits for its own lost connection to free the name, but not for another player', () => {
    useFakeTime()
    const stranger = renderAt('/pond/duck')
    stranger.receive('connect')
    stranger.answerJoin({ ok: false, reason: 'name-taken' })
    act(() => vi.advanceTimersByTime(RETRY_MS * 3))
    expect(joins(stranger.socket)).toBe(1)
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    stranger.unmount()

    const { socket, receive, answerJoin } = renderJoined('/pond/duck')
    receive('disconnect')
    receive('connect')
    answerJoin({ ok: false, reason: 'name-taken' })
    expect(screen.getByRole('alert')).toHaveTextContent('Your lost connection')
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    act(() => vi.advanceTimersByTime(RETRY_MS))
    expect(joins(socket)).toBe(3)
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

  it('opens the room again as it was after a lost connection', () => {
    const { socket, receive } = renderJoined('/pond/duck', { isPublic: true })
    receive('disconnect')
    receive('connect')
    expect(socket.emit).toHaveBeenLastCalledWith(
      'room:join',
      { room: 'pond', player: 'duck', isPublic: true },
      expect.any(Function),
    )
  })

  it('goes home during a game, which leaves the room', () => {
    const { socket } = renderJoined('/pond/duck', playing)
    socket.connect.mockClear()
    fireEvent.click(screen.getByRole('link', { name: 'Home' }))
    expect(screen.getByRole('button', { name: 'Join' })).toBeInTheDocument()
    expect(socket.disconnect).toHaveBeenCalledOnce()
    // The home page needs a connection of its own, opened after the room's is closed.
    expect(socket.connect).toHaveBeenCalledOnce()
    expect(socket.connect.mock.invocationCallOrder[0]).toBeGreaterThan(
      socket.disconnect.mock.invocationCallOrder[0]!,
    )
  })

  it('disconnects when leaving the page', () => {
    const { socket, unmount } = renderJoined('/pond/duck')
    unmount()
    expect(socket.disconnect).toHaveBeenCalledOnce()
  })
})

describe('lobby', () => {
  it('lists the players and lets the host start', () => {
    const { socket, receive } = renderJoined('/pond/duck')
    receive('game:state', gameState({ piece: null, nextKind: null }))
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'duck host you',
      'pig',
    ])
    fireEvent.click(screen.getByRole('button', { name: /Classic/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(socket.emit).toHaveBeenLastCalledWith('game:start', 'classic')
  })

  it('starts in the mode the host picked, and offers it again next time', () => {
    const { socket, receive } = renderJoined('/pond/duck')
    receive('game:state', gameState({ piece: null, nextKind: null }))
    fireEvent.click(screen.getByRole('button', { name: /Invisible/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(socket.emit).toHaveBeenLastCalledWith('game:start', 'invisible')

    receive('room:state', roomState({ isRunning: true, mode: 'invisible' }))
    expect(screen.getByText('Mode: Invisible')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Change mode' })).not.toBeInTheDocument()

    receive('room:state', roomState({ mode: 'invisible' }))
    expect(screen.getByRole('heading', { name: 'Invisible' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(socket.emit).toHaveBeenLastCalledWith('game:start', 'invisible')
  })

  it('shows the host the modes instead of the board, and again after going back', () => {
    const { receive } = renderJoined('/pond/duck')
    receive('game:state', { board: createBoard(), piece: null, nextKind: 'I', score: 0 })
    const board = () => screen.queryByRole('img', { name: 'Your board' })
    const players = () => screen.queryByRole('list', { name: 'Players' })
    expect(board()).not.toBeInTheDocument()
    expect(players()).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Classic/ }))
    expect(board()).toBeInTheDocument()
    expect(players()).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Change mode' }))
    expect(board()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Towers/ })).toBeInTheDocument()
  })

  it('lets a player who becomes host choose a mode', () => {
    const { receive } = renderJoined('/pond/pig')
    expect(screen.queryByText('Choose a mode')).not.toBeInTheDocument()
    receive('room:state', roomState({ host: 'pig' }))
    expect(screen.getByText('Choose a mode')).toBeInTheDocument()
  })

  it('gives each player a different animal', () => {
    renderJoined('/pond/duck')
    const pictures = screen
      .getAllByRole('listitem')
      .map((item) => item.querySelector('img')?.dataset.animal)
    expect(pictures).toEqual(['I', 'J'])
  })

  it('fills the empty board with animals until the first round starts', () => {
    const { receive } = renderJoined('/pond/pig')
    receive('game:state', gameState({ piece: null, nextKind: null }))
    const pile = () =>
      screen.getByRole('img', { name: 'Your board' }).parentElement!.querySelectorAll('img')
    expect(pile()).toHaveLength(7)

    receive('room:state', roomState(playing))
    receive('game:state', gameState())
    // Only the falling piece and its guide.
    expect(pile()).toHaveLength(2)

    receive('room:state', roomState())
    receive('game:over', { winner: null, seconds: null })
    receive('game:state', gameState({ piece: null, nextKind: null }))
    expect(pile()).toHaveLength(0)
  })

  const withClipboard = (writeText: () => Promise<void>) => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    onTestFinished(() => void Reflect.deleteProperty(navigator, 'clipboard'))
  }
  const pondLink = `${window.location.origin}/?room=pond`

  it('shows a link to the room between rounds, and copies it', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    withClipboard(writeText)
    const { receive } = renderJoined('/pond/pig')
    expect(screen.getByLabelText('Link to this room')).toHaveValue(pondLink)
    expect(screen.getByText(/^Private room/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(await screen.findByRole('button', { name: 'Copied!' })).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledExactlyOnceWith(pondLink)

    receive('room:state', roomState({ isPublic: true }))
    expect(screen.getByText(/^Public room/)).toBeInTheDocument()
    receive('room:state', roomState(playing))
    expect(screen.queryByLabelText('Link to this room')).not.toBeInTheDocument()
  })

  it('does not claim to have copied the link when the browser refuses', async () => {
    withClipboard(() => Promise.reject(new Error('denied')))
    renderJoined('/pond/duck')
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    await act(async () => {})
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
  })

  it('selects the link to copy by hand where there is no clipboard', () => {
    renderJoined('/pond/duck')
    expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument()
    const input = screen.getByLabelText<HTMLInputElement>('Link to this room')
    fireEvent.focus(input)
    expect(input.selectionEnd).toBe(pondLink.length)
  })

  it('makes the others wait for the host', () => {
    renderJoined('/pond/pig')
    expect(screen.getByText('Waiting for duck to start')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows the result until the next round starts', () => {
    const { receive } = renderJoined('/pond/duck', { isRunning: true })
    receive('game:state', gameState({ piece: null, nextKind: null }))
    receive('room:state', roomState())
    receive('game:over', { winner: 'pig', seconds: null })
    const result = screen.getByText('pig wins!')
    expect(result).toBeInTheDocument()
    // The same animal as in the list of players.
    const pig = within(screen.getByRole('list', { name: 'Players' })).getAllByRole('listitem')[1]!
    expect(result.parentElement!.querySelector('img')?.dataset.animal).toBe(
      pig.querySelector('img')?.dataset.animal,
    )
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument()

    receive('room:state', roomState({ isRunning: true }))
    expect(screen.queryByText('pig wins!')).not.toBeInTheDocument()
  })

  it('shows the best scores between rounds only, for the mode just played', () => {
    const { receive } = renderJoined('/pond/duck')
    receive(
      'leaderboard',
      leaderboards({
        classic: [{ name: 'pig', score: 300 }],
        gravity: [{ name: 'cow', score: 70 }],
      }),
    )
    const list = () => screen.queryByRole('list', { name: 'Best scores' })
    expect(list()).toHaveTextContent('pig 300')
    receive('room:state', roomState({ isRunning: true, mode: 'gravity' }))
    expect(list()).not.toBeInTheDocument()
    receive('room:state', roomState({ mode: 'gravity' }))
    expect(list()).toHaveTextContent('cow 70')
  })

  it('has no winner to announce after a solo game or a draw', () => {
    const { receive } = renderJoined('/pond/duck', { isRunning: true })
    receive('game:state', gameState())
    receive('room:state', roomState())
    receive('game:over', { winner: null, seconds: null })
    const result = screen.getByText('Game over')
    expect(result).toBeInTheDocument()
    expect(result.parentElement!.querySelector('img')).not.toBeInTheDocument()
  })
})

describe('look of each mode', () => {
  it('follows the mode of the room, and goes when the player leaves', () => {
    const { receive } = renderJoined('/pond/duck')
    const page = screen.getByRole('main')
    expect(page).toHaveAttribute('data-mode', 'classic')

    receive('room:state', roomState({ mode: 'invisible', isRunning: true }))
    expect(page).toHaveAttribute('data-mode', 'invisible')

    receive('disconnect')
    expect(page).not.toHaveAttribute('data-mode')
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
    expect(animals('Your board')).toEqual(['T', 'T'])
    expect(animals('Next piece')).toEqual(['I'])
  })

  const guides = () =>
    screen.getByRole('img', { name: 'Your board' }).querySelectorAll('[data-guide]')

  it('shows where the piece will land, until the round ends', () => {
    const { receive } = renderPlaying()
    expect(guides()).toHaveLength(1)
    receive('room:state', roomState())
    expect(guides()).toHaveLength(0)
  })

  it('has no landing guide in invisible mode, where it would be wrong', () => {
    const { receive } = renderPlaying()
    receive('room:state', roomState({ ...playing, mode: 'invisible' }))
    expect(guides()).toHaveLength(0)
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

  it('lists the keys, before and during a game', () => {
    const { receive } = renderJoined('/pond/duck')
    const rows = () => {
      const legend = within(screen.getByRole('region', { name: 'Keys' }))
      const actions = legend.getAllByRole('definition').map((action) => action.textContent)
      return legend.getAllByRole('term').map((key, i) => [key.textContent, actions[i]])
    }
    const expected = [
      ['←', 'Move left'],
      ['→', 'Move right'],
      ['↑', 'Rotate'],
      ['↓', 'Soft drop'],
      ['Space', 'Hard drop'],
    ]
    expect(rows()).toEqual(expected)
    receive('room:state', roomState(playing))
    expect(rows()).toEqual(expected)
  })

  describe('holding keys', () => {
    const { delayMs, repeatMs } = KEY_TIMING
    const holdKeys = () => {
      vi.useFakeTimers()
      onTestFinished(() => void vi.useRealTimers())
      const app = renderPlaying()
      const down = (code: string, options = {}) => fireEvent.keyDown(window, { code, ...options })
      const up = (code: string) => fireEvent.keyUp(window, { code })
      /** The inputs sent since the last call. */
      const sent = () => {
        const inputs = app.socket.emit.mock.calls.map(([, input]) => input as string)
        app.socket.emit.mockClear()
        return inputs
      }
      return { ...app, down, up, sent }
    }

    it('repeats movement at our own pace until the key comes up', () => {
      const { down, up, sent } = holdKeys()
      down('ArrowLeft')
      vi.advanceTimersByTime(delayMs - 1)
      expect(down('ArrowLeft', { repeat: true })).toBe(false)
      expect(sent()).toEqual(['left'])
      vi.advanceTimersByTime(1 + 2 * repeatMs)
      expect(sent()).toEqual(['left', 'left', 'left'])
      up('ArrowLeft')
      vi.advanceTimersByTime(1000)
      expect(sent()).toEqual([])
    })

    it('does not repeat drops or turns', () => {
      const { down, sent } = holdKeys()
      down('Space')
      down('ArrowUp')
      vi.advanceTimersByTime(1000)
      expect(sent()).toEqual(['hardDrop', 'rotate'])
    })

    it('keeps moving while the player turns the piece', () => {
      const { down, up, sent } = holdKeys()
      down('ArrowLeft')
      down('ArrowUp')
      up('ArrowUp')
      vi.advanceTimersByTime(delayMs)
      expect(sent()).toEqual(['left', 'rotate', 'left'])
    })

    it('follows the last direction when both are held', () => {
      const { down, up, sent } = holdKeys()
      down('ArrowLeft')
      down('ArrowRight')
      up('ArrowLeft')
      vi.advanceTimersByTime(delayMs)
      expect(sent()).toEqual(['left', 'right', 'right'])
    })

    it.each([
      ['the window loses focus', () => fireEvent.blur(window)],
      ['a shortcut starts', () => fireEvent.keyDown(window, { code: 'MetaLeft', metaKey: true })],
    ])('stops when %s, because the key may come up unseen', (_case, interrupt) => {
      const { down, sent } = holdKeys()
      down('ArrowLeft')
      interrupt()
      vi.advanceTimersByTime(1000)
      expect(sent()).toEqual(['left'])
    })

    it('stops when the player is out', () => {
      const { down, sent, receive } = holdKeys()
      down('ArrowDown')
      receive('room:state', roomState({ isRunning: true }))
      receive('game:state', gameState({ piece: null, nextKind: null }))
      vi.advanceTimersByTime(1000)
      expect(sent()).toEqual(['softDrop'])
    })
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

describe('touch controls', () => {
  const renderPlaying = () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    const app = renderJoined('/pond/duck', playing)
    app.receive('game:state', gameState())
    app.socket.emit.mockClear()
    return app
  }
  const button = (name: string) => screen.getByRole('button', { name })

  it.each([
    ['Move left', 'left'],
    ['Move right', 'right'],
    ['Rotate', 'rotate'],
    ['Soft drop', 'softDrop'],
    ['Hard drop', 'hardDrop'],
  ])('sends one input for a tap on %s', (name, input) => {
    const { socket } = renderPlaying()
    fireEvent.pointerDown(button(name))
    fireEvent.pointerUp(button(name))
    vi.advanceTimersByTime(1000)
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith('game:input', input)
  })

  it('repeats movement while held, but not drops or turns', () => {
    const { socket } = renderPlaying()
    fireEvent.pointerDown(button('Move left'))
    vi.advanceTimersByTime(TOUCH_TIMING.delayMs + 2 * TOUCH_TIMING.repeatMs)
    fireEvent.pointerUp(button('Move left'))
    expect(socket.emit).toHaveBeenCalledTimes(4)
    socket.emit.mockClear()
    for (const name of ['Hard drop', 'Rotate']) fireEvent.pointerDown(button(name))
    vi.advanceTimersByTime(1000)
    expect(socket.emit).toHaveBeenCalledTimes(2)
  })

  it('disappears and stops repeating once the player is out', () => {
    const { socket, receive } = renderPlaying()
    fireEvent.pointerDown(button('Soft drop'))
    receive('game:state', gameState({ piece: null, nextKind: null }))
    vi.advanceTimersByTime(1000)
    expect(screen.queryByRole('group', { name: 'Controls' })).not.toBeInTheDocument()
    expect(socket.emit).toHaveBeenCalledOnce()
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

describe('towers mode', () => {
  const tower: TowerState = {
    pieces: [
      { id: 0, kind: 'O', x: 4, y: 16.02, rotation: 0.1 },
      { id: 1, kind: 'S', x: 3, y: 2, rotation: 1 },
    ],
    nextKind: 'Z',
    height: 7.5,
    holdMs: 0,
  }

  const renderTowers = () => {
    const app = renderJoined('/pond/duck', { ...playing, mode: 'towers' })
    app.receive('tower:state', tower)
    app.socket.emit.mockClear()
    return app
  }

  it('draws the tower with its height, and sends key presses', () => {
    const { socket } = renderTowers()
    expect(animals('Your tower')).toEqual(['O', 'S'])
    expect(animals('Next piece')).toEqual(['Z'])
    expect(screen.getByRole('group', { name: 'Controls' })).toBeInTheDocument()
    expect(screen.getByLabelText('Height')).toHaveTextContent('7.5 / 12')
    expect(screen.queryByRole('img', { name: 'Your board' })).not.toBeInTheDocument()
    fireEvent.keyDown(window, { code: 'ArrowUp' })
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith('game:input', 'rotate')
  })

  it('counts down while the tower is above the line', () => {
    const { receive } = renderTowers()
    expect(screen.queryByText(/Hold on/)).not.toBeInTheDocument()
    receive('tower:state', { ...tower, holdMs: 1200 })
    expect(screen.getByText('Hold on! 1.8 s')).toBeInTheDocument()
  })

  it("shows opponents' heights", () => {
    const { receive } = renderTowers()
    receive('tower:opponents', [
      { name: 'pig', height: 6, isHolding: false },
      { name: 'cat', height: 12.4, isHolding: true },
    ])
    const meter = screen.getByRole('img', { name: 'pig: height 6 of 12' })
    expect((meter.firstElementChild as HTMLElement).style.height).toBe('50%')
    expect(screen.getByText('Holding!')).toBeInTheDocument()
  })

  it('lets the host start from the middle of the tower field', () => {
    const { socket, receive } = renderTowers()
    receive('room:state', roomState({ mode: 'towers' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(socket.emit).toHaveBeenLastCalledWith('game:start', 'towers')
  })

  it("shows the winner's time", () => {
    const { receive } = renderTowers()
    receive('room:state', roomState({ mode: 'towers' }))
    receive('game:over', { winner: 'duck', seconds: 42.35 })
    expect(screen.getByText('duck wins!')).toBeInTheDocument()
    expect(screen.getByText(/^Time: 42\.\d s$/)).toBeInTheDocument()
  })

  it('shows an empty platform to a player who was not in the last round', () => {
    const { receive } = renderJoined('/pond/pig', { mode: 'towers' })
    receive('tower:state', null)
    expect(animals('Your tower')).toEqual([])
  })
})
