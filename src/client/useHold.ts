import { useCallback, useEffect, useRef } from 'react'
import type { Input } from '../shared/protocol.ts'
import { sendInput } from './actions.ts'
import { useAppDispatch } from './store.ts'
import { REPEATABLE } from './streams.ts'

/** How long to hold a button before it repeats, and how often it then does. */
export const HOLD_DELAY_MS = 220
export const REPEAT_MS = 70

/**
 * Sends an input when a button is pressed, and again while it is held. The system does this
 * for keys, but not for buttons.
 */
export const useHold = (input: Input) => {
  const dispatch = useAppDispatch()
  const timer = useRef<number | undefined>(undefined)

  const release = useCallback(() => window.clearTimeout(timer.current), [])

  const press = useCallback(() => {
    const repeat = () => {
      dispatch(sendInput(input))
      timer.current = window.setTimeout(repeat, REPEAT_MS)
    }
    window.clearTimeout(timer.current)
    dispatch(sendInput(input))
    if (REPEATABLE.includes(input)) timer.current = window.setTimeout(repeat, HOLD_DELAY_MS)
  }, [dispatch, input])

  // The buttons disappear when the player is out, perhaps with a finger still on one.
  useEffect(() => release, [release])

  return { press, release }
}
