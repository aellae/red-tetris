import flyd from 'flyd'
import { useEffect } from 'react'
import { sendInput } from './actions.ts'
import { useAppDispatch } from './store.ts'
import { keyPresses, toInputs } from './streams.ts'

/** Sends the player's key presses to the server while `isActive`. */
export const useControls = (isActive: boolean) => {
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (!isActive) return
    const keys = keyPresses(window)
    flyd.on((input) => dispatch(sendInput(input)), toInputs(keys))
    // Ending a stream also ends every stream derived from it.
    return () => {
      keys.end(true)
    }
  }, [dispatch, isActive])
}
