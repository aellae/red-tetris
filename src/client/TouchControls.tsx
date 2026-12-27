import { useEffect, useState } from 'react'
import { INPUTS, type Input } from '../shared/protocol.ts'
import { sendInput } from './actions.ts'
import { CONTROLS } from './controls.ts'
import { createHolds, TOUCH_TIMING } from './holds.ts'
import { useAppDispatch } from './store.ts'
import styles from './TouchControls.module.css'

type ButtonProps = Readonly<{ input: Input; press: () => void; release: () => void }>

const TouchButton = ({ input, press, release }: ButtonProps) => {
  const { label, symbol } = CONTROLS[input]
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      // A long press would open a menu on some phones.
      onContextMenu={(event) => event.preventDefault()}
    >
      {symbol}
    </button>
  )
}

/** The game keys as buttons. CSS only shows them on touch screens. */
export const TouchControls = () => {
  const dispatch = useAppDispatch()
  const [holds] = useState(() =>
    createHolds((input) => dispatch(sendInput(input)), TOUCH_TIMING),
  )

  // The buttons disappear when the player is out, perhaps with a finger still on one.
  useEffect(() => holds.releaseAll, [holds])

  // On a phone the Start button is below the board, so the host has scrolled down to it.
  // The braces matter: new browsers return a promise here, which React would take for a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className={styles.controls} role="group" aria-label="Controls">
      {INPUTS.map((input) => (
        <TouchButton
          key={input}
          input={input}
          press={() => holds.press(input)}
          release={() => holds.release(input)}
        />
      ))}
    </div>
  )
}
