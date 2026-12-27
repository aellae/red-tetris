import { useEffect } from 'react'
import type { Input } from '../shared/protocol.ts'
import { sendInput } from './actions.ts'
import { useAppDispatch } from './store.ts'

const KEYS: Readonly<Record<string, Input>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'rotate',
  ArrowDown: 'softDrop',
  Space: 'hardDrop',
}

/** Holding a key repeats these. Holding Space must not drop piece after piece. */
const REPEATABLE: readonly Input[] = ['left', 'right', 'softDrop']

/** Sends the player's key presses to the server while `isActive`. */
export const useControls = (isActive: boolean) => {
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (!isActive) return
    const onKeyDown = (event: KeyboardEvent) => {
      const input = KEYS[event.code]
      if (!input || event.ctrlKey || event.metaKey || event.altKey) return
      // Otherwise arrows and Space would also scroll the page.
      event.preventDefault()
      if (event.repeat && !REPEATABLE.includes(input)) return
      dispatch(sendInput(input))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dispatch, isActive])
}
