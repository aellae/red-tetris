import type { GameMode, Input, JoinRequest } from '../shared/protocol.ts'
import { entered, joined, left, refused } from './roomSlice.ts'
import type { AppThunk } from './store.ts'

/** Connects without joining a room, which is enough to receive the leaderboard and the public rooms. */
export const openConnection = (): AppThunk => (_dispatch, _getState, socket) => {
  socket.connect()
}

/** Connecting triggers the join: see `bindSocket`. */
export const enterRoom =
  (request: JoinRequest): AppThunk =>
  (dispatch, _getState, socket) => {
    dispatch(entered(request))
    socket.connect()
  }

/** The server takes a closed connection as leaving. */
export const leaveRoom = (): AppThunk => (dispatch, _getState, socket) => {
  socket.disconnect()
  dispatch(left())
}

export const requestJoin = (): AppThunk => (dispatch, getState, socket) => {
  const { request } = getState().room
  if (!request) return
  socket.emit('room:join', request, (reply) => {
    dispatch(reply.ok ? joined() : refused(reply.reason))
  })
}

export const startGame =
  (mode: GameMode): AppThunk =>
  (_dispatch, _getState, socket) => {
    socket.emit('game:start', mode)
  }

export const sendInput =
  (input: Input): AppThunk =>
  (_dispatch, _getState, socket) => {
    socket.emit('game:input', input)
  }
