import type { Socket } from 'socket.io-client'
import { connected, disconnected } from './connectionSlice.ts'
import type { AppStore } from './store.ts'

/** Turns socket events into Redux actions, so components only ever read the store. */
export const bindSocket = (socket: Pick<Socket, 'on'>, store: AppStore) => {
  socket.on('connect', () => store.dispatch(connected()))
  socket.on('disconnect', () => store.dispatch(disconnected()))
}
