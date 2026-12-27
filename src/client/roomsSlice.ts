import { type PayloadAction, createSlice } from '@reduxjs/toolkit'
import type { RoomSummary } from '../shared/protocol.ts'
import { connectionLost, left } from './roomSlice.ts'

/** The public rooms, as last sent by the server. Not updated while in a room. */
const initialState: readonly RoomSummary[] = []

const roomsSlice = createSlice({
  name: 'rooms',
  initialState,
  reducers: {
    roomsUpdated: (_, { payload }: PayloadAction<readonly RoomSummary[]>) => payload,
  },
  extraReducers: (builder) => {
    builder.addCase(left, () => initialState).addCase(connectionLost, () => initialState)
  },
})

export const { roomsUpdated } = roomsSlice.actions
export const roomsReducer = roomsSlice.reducer
