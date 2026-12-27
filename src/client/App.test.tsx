import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { JoinReply, RoomState } from '../shared/protocol.ts'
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
  ...state,
})

const renderJoined = (url: string, state?: Partial<RoomState>) => {
  const app = renderAt(url)
  app.receive('connect')
  app.receive('room:state', roomState(state))
  app.answerJoin({ ok: true })
  return app
}

it('explains how to join on the home page, without connecting', () => {
  const { socket } = renderAt('/')
  expect(screen.getByText('/room/player_name')).toBeInTheDocument()
  expect(socket.connect).not.toHaveBeenCalled()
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
    expect(socket.emit).toHaveBeenLastCalledWith('game:start')
  })

  it('makes the others wait for the host', () => {
    renderJoined('/pond/pig')
    expect(screen.getByText('Waiting for duck to start')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows the result until the next round starts', () => {
    const { receive } = renderJoined('/pond/duck', { isRunning: true })
    expect(screen.getByText('Game running')).toBeInTheDocument()
    receive('room:state', roomState())
    receive('game:over', { winner: 'pig' })
    expect(screen.getByText('pig wins!')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument()

    receive('room:state', roomState({ isRunning: true }))
    expect(screen.queryByText('pig wins!')).not.toBeInTheDocument()
  })

  it('has no winner to announce after a solo game or a draw', () => {
    const { receive } = renderJoined('/pond/duck')
    receive('game:over', { winner: null })
    expect(screen.getByText('Game over')).toBeInTheDocument()
  })
})
