import { expect, it, vi } from 'vitest'
import { bindPage } from './bindPage.ts'
import type { GameSocket } from './store.ts'

const setUp = () => {
  const socket = { on: vi.fn(), emit: vi.fn(), connect: vi.fn(), disconnect: vi.fn() }
  const page = new EventTarget()
  bindPage(page, socket as unknown as GameSocket)
  return { socket, page }
}

it('disconnects when the page goes away', () => {
  const { socket, page } = setUp()
  page.dispatchEvent(new Event('pagehide'))
  expect(socket.disconnect).toHaveBeenCalledOnce()
})

it('connects again only when the page is restored', () => {
  const { socket, page } = setUp()
  const show = (persisted: boolean) =>
    page.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }))
  show(false)
  expect(socket.connect).not.toHaveBeenCalled()
  show(true)
  expect(socket.connect).toHaveBeenCalledOnce()
})
