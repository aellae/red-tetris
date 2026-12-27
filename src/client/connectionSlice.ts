import { createSlice } from '@reduxjs/toolkit'

const connectionSlice = createSlice({
  name: 'connection',
  initialState: { online: false },
  reducers: {
    connected: () => ({ online: true }),
    disconnected: () => ({ online: false }),
  },
})

export const { connected, disconnected } = connectionSlice.actions
export const connectionReducer = connectionSlice.reducer
