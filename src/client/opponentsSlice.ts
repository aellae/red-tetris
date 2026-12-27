import { type PayloadAction, createSlice } from '@reduxjs/toolkit'
import type { OpponentSpectrum } from '../shared/protocol.ts'
import { connectionLost, entered, left } from './roomSlice.ts'

const initialState: readonly OpponentSpectrum[] = []

const opponentsSlice = createSlice({
  name: 'opponents',
  initialState,
  reducers: {
    spectrumsUpdated: (_, { payload }: PayloadAction<readonly OpponentSpectrum[]>) => payload,
  },
  extraReducers: (builder) => {
    builder
      .addCase(entered, () => initialState)
      .addCase(left, () => initialState)
      .addCase(connectionLost, () => initialState)
  },
})

export const { spectrumsUpdated } = opponentsSlice.actions
export const opponentsReducer = opponentsSlice.reducer
