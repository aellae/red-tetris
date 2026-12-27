import { expect, it, vi } from 'vitest'
import { bindPage } from './bindPage.ts'
import { entered } from './roomSlice.ts'
import { type GameSocket, createStore } from './store.ts'

const setUp = () => {
  const socket = { on: vi.fn(), emit: vi.fn(), connect: vi.fn(), disconnect: vi.fn() }
  const store = createStore(socket as unknown as GameSocket)
  const page = new EventTarget()
  bindPage(page, socket as unknown as GameSocket, store)
  const show = (persisted: boolean) =>
    page.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }))
  return { socket, store, page, show }
}

it('disconnects when the page goes away', () => {
  const { socket, page } = setUp()
  page.dispatchEvent(new Event('pagehide'))
  expect(socket.disconnect).toHaveBeenCalledOnce()
})

it('connects again only when a page in a room is restored', () => {
  const { socket, store, show } = setUp()
  show(true)
  store.dispatch(entered({ room: 'pond', player: 'duck' }))
  show(false)
  expect(socket.connect).not.toHaveBeenCalled()
  show(true)
  expect(socket.connect).toHaveBeenCalledOnce()
})
