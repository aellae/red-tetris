import type { UnknownAction } from '@reduxjs/toolkit'
import flyd from 'flyd'
import mergeAll from 'flyd/module/mergeall'
import { requestJoin } from './actions.ts'
import { gameUpdated } from './gameSlice.ts'
import { leaderboardUpdated } from './leaderboardSlice.ts'
import { spectrumsUpdated } from './opponentsSlice.ts'
import { connectionLost, gameOver, roomUpdated } from './roomSlice.ts'
import { roomsUpdated } from './roomsSlice.ts'
import type { AppStore, AppThunk, GameSocket } from './store.ts'
import { type MessageName, type Payload, messages } from './streams.ts'
import { opponentTowersUpdated, towerUpdated } from './towerSlice.ts'

type AppAction = UnknownAction | AppThunk

/**
 * Merges all server messages into one stream of Redux actions, so components only ever read
 * the store.
 */
export const bindSocket = (socket: GameSocket, store: AppStore) => {
  const actionsFor = <Name extends MessageName>(
    name: Name,
    toAction: (payload: Payload<Name>) => AppAction,
  ) => flyd.map(toAction, messages(socket, name))

  const actions = mergeAll([
    // Also runs when socket.io reconnects by itself, which joins the room again.
    actionsFor('connect', () => requestJoin()),
    actionsFor('disconnect', () => connectionLost()),
    actionsFor('room:state', roomUpdated),
    actionsFor('game:state', gameUpdated),
    actionsFor('game:spectrums', spectrumsUpdated),
    actionsFor('leaderboard', leaderboardUpdated),
    actionsFor('rooms', roomsUpdated),
    actionsFor('tower:state', towerUpdated),
    actionsFor('tower:opponents', opponentTowersUpdated),
    actionsFor('game:over', gameOver),
  ])
  flyd.on((action) => {
    store.dispatch(action)
  }, actions)
}
