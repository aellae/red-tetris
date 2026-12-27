import { useState } from 'react'
import { GAME_MODES, type GameMode } from '../shared/protocol.ts'
import { startGame } from './actions.ts'
import cardStyles from './Card.module.css'
import styles from './HostControls.module.css'
import { ModeBadge } from './ModeBadge.tsx'
import { MODE_TEXTS } from './modes.ts'
import { RadioOption } from './RadioOption.tsx'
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
          <RadioOption
            key={option}
            group="mode"
            {...MODE_TEXTS[option]}
            picture={<ModeBadge mode={option} />}
            isChecked={option === mode}
            onPick={() => setMode(option)}
          />
        ))}
      </fieldset>
      <button type="button" onClick={() => dispatch(startGame(mode))}>
        {isRestart ? 'Play again' : 'Start'}
      </button>
    </>
  )
}
