import { type ThunkAction, type UnknownAction, configureStore } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'
import type { Socket } from 'socket.io-client'
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/protocol.ts'
import { gameReducer } from './gameSlice.ts'
import { leaderboardReducer } from './leaderboardSlice.ts'
import { opponentsReducer } from './opponentsSlice.ts'
import { roomReducer } from './roomSlice.ts'
import { roomsReducer } from './roomsSlice.ts'
import { towerReducer } from './towerSlice.ts'

export type GameSocket = Pick<
  Socket<ServerToClientEvents, ClientToServerEvents>,
  'on' | 'emit' | 'connect' | 'disconnect'
>

/** Thunks receive the socket as an argument, so components never touch it. */
export const createStore = (socket: GameSocket) =>
  configureStore({
    reducer: {
      room: roomReducer,
      game: gameReducer,
      opponents: opponentsReducer,
      leaderboard: leaderboardReducer,
      rooms: roomsReducer,
      tower: towerReducer,
    },
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: socket } }),
  })

export type AppStore = ReturnType<typeof createStore>
export type RootState = ReturnType<AppStore['getState']>
export type AppThunk = ThunkAction<void, RootState, GameSocket, UnknownAction>
export const useAppSelector = useSelector.withTypes<RootState>()
export const useAppDispatch = useDispatch.withTypes<AppStore['dispatch']>()
