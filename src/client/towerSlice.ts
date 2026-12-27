import { type PayloadAction, createSlice } from '@reduxjs/toolkit'
import type { OpponentTower, TowerState } from '../shared/protocol.ts'
import { connectionLost, entered, left } from './roomSlice.ts'

type State = Readonly<{ own: TowerState | null; opponents: readonly OpponentTower[] }>

const initialState: State = { own: null, opponents: [] }

const towerSlice = createSlice({
  name: 'tower',
  initialState,
  reducers: {
    towerUpdated: (state, { payload }: PayloadAction<TowerState | null>): State => ({
      ...state,
      own: payload,
    }),
    opponentTowersUpdated: (
      state,
      { payload }: PayloadAction<readonly OpponentTower[]>,
    ): State => ({ ...state, opponents: payload }),
  },
  extraReducers: (builder) => {
    builder
      .addCase(entered, () => initialState)
      .addCase(left, () => initialState)
      .addCase(connectionLost, () => initialState)
  },
})

export const { towerUpdated, opponentTowersUpdated } = towerSlice.actions
export const towerReducer = towerSlice.reducer
