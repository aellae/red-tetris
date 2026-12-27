import { type PayloadAction, createSlice } from '@reduxjs/toolkit'
import type { ScoreEntry } from '../shared/protocol.ts'

const initialState: readonly ScoreEntry[] = []

const leaderboardSlice = createSlice({
  name: 'leaderboard',
  initialState,
  reducers: {
    leaderboardUpdated: (_, { payload }: PayloadAction<readonly ScoreEntry[]>) => payload,
  },
})

export const { leaderboardUpdated } = leaderboardSlice.actions
export const leaderboardReducer = leaderboardSlice.reducer
