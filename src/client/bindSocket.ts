import { requestJoin } from './actions.ts'
import { gameUpdated } from './gameSlice.ts'
import { leaderboardUpdated } from './leaderboardSlice.ts'
import { spectrumsUpdated } from './opponentsSlice.ts'
import { connectionLost, gameOver, roomUpdated } from './roomSlice.ts'
import type { AppStore, GameSocket } from './store.ts'

/** Turns socket events into Redux actions, so components only ever read the store. */
export const bindSocket = (socket: GameSocket, store: AppStore) => {
  // Also runs when socket.io reconnects by itself, which joins the room again.
  socket.on('connect', () => store.dispatch(requestJoin()))
  socket.on('disconnect', () => store.dispatch(connectionLost()))
  socket.on('room:state', (state) => store.dispatch(roomUpdated(state)))
  socket.on('game:state', (state) => store.dispatch(gameUpdated(state)))
  socket.on('game:spectrums', (spectrums) => store.dispatch(spectrumsUpdated(spectrums)))
  socket.on('leaderboard', (entries) => store.dispatch(leaderboardUpdated(entries)))
  socket.on('game:over', (result) => store.dispatch(gameOver(result)))
}
