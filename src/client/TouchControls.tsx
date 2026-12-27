import { useEffect } from 'react'
import { INPUTS, type Input } from '../shared/protocol.ts'
import styles from './TouchControls.module.css'
import { useHold } from './useHold.ts'

const BUTTONS: Readonly<Record<Input, { label: string; symbol: string }>> = {
  left: { label: 'Move left', symbol: '←' },
  right: { label: 'Move right', symbol: '→' },
  rotate: { label: 'Rotate', symbol: '↻' },
  softDrop: { label: 'Soft drop', symbol: '↓' },
  hardDrop: { label: 'Hard drop', symbol: '↓↓' },
}

const TouchButton = ({ input }: { input: Input }) => {
  const { press, release } = useHold(input)
  const { label, symbol } = BUTTONS[input]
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
  // On a phone the Start button is below the board, so the host has scrolled down to it.
  // The braces matter: new browsers return a promise here, which React would take for a cleanup.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className={styles.controls} role="group" aria-label="Controls">
      {INPUTS.map((input) => (
        <TouchButton key={input} input={input} />
      ))}
    </div>
  )
}
