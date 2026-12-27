import { useState } from 'react'
import { GAME_MODES, type GameMode } from '../shared/protocol.ts'
import { startGame } from './actions.ts'
import cardStyles from './Card.module.css'
import styles from './HostControls.module.css'
import { MODE_TEXTS } from './modes.ts'
import { useAppDispatch } from './store.ts'

type Props = Readonly<{ lastMode: GameMode; isRestart: boolean }>

/** Lets the host pick a mode and start. The choice is only sent when the round starts. */
export const HostControls = ({ lastMode, isRestart }: Props) => {
  const dispatch = useAppDispatch()
  const [mode, setMode] = useState(lastMode)

  return (
    <>
      <fieldset className={`${cardStyles.card} ${styles.modes}`}>
        <legend>Mode</legend>
        {GAME_MODES.map((option) => (
          <label key={option} className={styles.mode}>
            <input
              type="radio"
              name="mode"
              checked={option === mode}
              onChange={() => setMode(option)}
            />
            <span>
              <strong>{MODE_TEXTS[option].name}</strong>
              <br />
              {MODE_TEXTS[option].description}
            </span>
          </label>
        ))}
      </fieldset>
      <button type="button" onClick={() => dispatch(startGame(mode))}>
        {isRestart ? 'Play again' : 'Start'}
      </button>
    </>
  )
}
