import type { AppStore, GameSocket } from './store.ts'

/**
 * Leaves the room when the page goes away. Browsers can keep a page frozen for the Back button
 * with its socket still open, and the server would go on counting that player as present.
 */
export const bindPage = (page: EventTarget, socket: GameSocket, store: AppStore) => {
  page.addEventListener('pagehide', () => socket.disconnect())
  page.addEventListener('pageshow', (event) => {
    const isRestored = (event as PageTransitionEvent).persisted
    if (isRestored && store.getState().room.request) socket.connect()
  })
}
