import type { Socket } from 'socket.io-client'
import { expect, it } from 'vitest'
import { bindSocket } from './bindSocket.ts'
import { createStore } from './store.ts'

it('mirrors the socket connection in the store', () => {
  const handlers = new Map<string, () => void>()
  const socket = { on: (event: string, handler: () => void) => handlers.set(event, handler) }
  const store = createStore()
  bindSocket(socket as unknown as Pick<Socket, 'on'>, store)

  handlers.get('connect')?.()
  expect(store.getState().connection.online).toBe(true)
  handlers.get('disconnect')?.()
  expect(store.getState().connection.online).toBe(false)
})
