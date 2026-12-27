import { type PayloadAction, createSlice } from '@reduxjs/toolkit'
import type { GameState } from '../shared/protocol.ts'
import { connectionLost, entered, left } from './roomSlice.ts'

/** The player's own field as last sent by the server, or null outside a room. */
const initialState = null as GameState | null

const gameSlice = createSlice({
  name: 'game',
  initialState,
  reducers: {
    gameUpdated: (_, { payload }: PayloadAction<GameState>) => payload,
  },
  extraReducers: (builder) => {
    builder
      .addCase(entered, () => null)
      .addCase(left, () => null)
      .addCase(connectionLost, () => null)
  },
})

export const { gameUpdated } = gameSlice.actions
export const gameReducer = gameSlice.reducer
