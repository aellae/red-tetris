import { act, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { App } from './App.tsx'
import { connected, disconnected } from './connectionSlice.ts'
import { createStore } from './store.ts'

const renderAt = (url: string) => {
  const store = createStore()
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[url]}>
        <App />
      </MemoryRouter>
    </Provider>,
  )
  return store
}

describe('App', () => {
  it('explains how to join on the home page', () => {
    renderAt('/')
    expect(screen.getByText('/room/player_name')).toBeInTheDocument()
  })

  it('reads the room and player name from the URL', () => {
    renderAt('/pond/duck')
    expect(screen.getByText('pond')).toBeInTheDocument()
    expect(screen.getByText('duck')).toBeInTheDocument()
  })

  it('follows the connection state', () => {
    const store = renderAt('/pond/duck')
    expect(screen.getByRole('status')).toHaveTextContent('Connecting…')
    act(() => void store.dispatch(connected()))
    expect(screen.getByRole('status')).toHaveTextContent('Connected')
    act(() => void store.dispatch(disconnected()))
    expect(screen.getByRole('status')).toHaveTextContent('Connecting…')
  })
})
