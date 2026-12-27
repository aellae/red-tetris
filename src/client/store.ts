import { configureStore } from '@reduxjs/toolkit'
import { useSelector } from 'react-redux'
import { connectionReducer } from './connectionSlice.ts'

export const createStore = () => configureStore({ reducer: { connection: connectionReducer } })

export type AppStore = ReturnType<typeof createStore>
export type RootState = ReturnType<AppStore['getState']>
export const useAppSelector = useSelector.withTypes<RootState>()
