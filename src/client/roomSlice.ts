import { type PayloadAction, createSlice } from '@reduxjs/toolkit'
import type { GameResult, JoinRefusal, JoinRequest, RoomState } from '../shared/protocol.ts'

type State = Readonly<{
  /** The room and name from the URL, or null outside a room. */
  request: JoinRequest | null
  status: 'connecting' | 'joined' | 'refused'
  refusal: JoinRefusal | null
  /** How often the server refused, so that every refusal can plan the next attempt. */
  refusals: number
  /** Whether this page has been in the room, perhaps before it lost the connection. */
  wasJoined: boolean
  room: RoomState | null
  /** How the last round ended, until the next one starts. */
  result: GameResult | null
}>

const initialState: State = {
  request: null,
  status: 'connecting',
  refusal: null,
  refusals: 0,
  wasJoined: false,
  room: null,
  result: null,
}

const roomSlice = createSlice({
  name: 'room',
  initialState,
  reducers: {
    entered: (_, { payload }: PayloadAction<JoinRequest>): State => ({
      ...initialState,
      request: payload,
    }),
    left: () => initialState,
    joined: (state): State => ({ ...state, status: 'joined', refusal: null, wasJoined: true }),
    refused: (state, { payload }: PayloadAction<JoinRefusal>): State => ({
      ...state,
      status: 'refused',
      refusal: payload,
      refusals: state.refusals + 1,
    }),
    /** The server forgets a player who loses the connection, so nothing we knew still holds. */
    connectionLost: ({ request, wasJoined }): State => ({ ...initialState, request, wasJoined }),
    roomUpdated: (state, { payload }: PayloadAction<RoomState>): State => ({
      ...state,
      // Whoever reconnects first opens the room again, so it has to come back as it was.
      request: state.request && { ...state.request, isPublic: payload.isPublic },
      room: payload,
      result: payload.isRunning ? null : state.result,
    }),
    gameOver: (state, { payload }: PayloadAction<GameResult>): State => ({
      ...state,
      result: payload,
    }),
  },
})

export const { entered, left, joined, refused, connectionLost, roomUpdated, gameOver } =
  roomSlice.actions
export const roomReducer = roomSlice.reducer
