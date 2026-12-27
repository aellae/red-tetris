import { type PayloadAction, createSlice } from '@reduxjs/toolkit'
import type { Leaderboards } from '../shared/protocol.ts'

const initialState: Leaderboards = { classic: [], invisible: [], gravity: [], towers: [] }

const leaderboardSlice = createSlice({
  name: 'leaderboard',
  initialState,
  reducers: {
    leaderboardUpdated: (_, { payload }: PayloadAction<Leaderboards>) => payload,
  },
})

export const { leaderboardUpdated } = leaderboardSlice.actions
export const leaderboardReducer = leaderboardSlice.reducer
