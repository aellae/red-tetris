import flyd from 'flyd'
import { useEffect } from 'react'
import { sendInput } from './actions.ts'
import { createHolds, KEY_TIMING } from './holds.ts'
import { useAppDispatch } from './store.ts'
import { events, toInterruptions, toPresses, toReleases } from './streams.ts'

/** Sends the player's key presses to the server while `isActive`. */
export const useControls = (isActive: boolean) => {
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (!isActive) return
    const keysDown = events<KeyboardEvent>(window, 'keydown')
    const keysUp = events<KeyboardEvent>(window, 'keyup')
    const blurs = events(window, 'blur')
    const holds = createHolds((input) => dispatch(sendInput(input)), KEY_TIMING)
    flyd.on(holds.press, toPresses(keysDown))
    flyd.on(holds.release, toReleases(keysUp))
    flyd.on(holds.releaseAll, toInterruptions(keysDown, blurs))
    return () => {
      // Ending a stream also ends every stream derived from it.
      keysDown.end(true)
      keysUp.end(true)
      blurs.end(true)
      holds.releaseAll()
    }
  }, [dispatch, isActive])
}
