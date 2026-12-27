import { useState } from 'react'
import { GAME_MODES, type GameMode } from '../shared/protocol.ts'
import { isRace } from '../shared/score.ts'
import { AnimalPicture } from './AnimalPicture.tsx'
import cardStyles from './Card.module.css'
import styles from './Leaderboard.module.css'
import { ModeBadge } from './ModeBadge.tsx'
import { MODE_TEXTS } from './modes.ts'
import { useAppSelector } from './store.ts'

type Props = Readonly<{ initialMode?: GameMode }>

/** The best scores of all rooms, for one mode at a time. */
export const Leaderboard = ({ initialMode = 'classic' }: Props) => {
  const [mode, setMode] = useState(initialMode)
  const entries = useAppSelector((state) => state.leaderboard[mode])

  return (
    <section className={`${cardStyles.card} ${styles.leaderboard}`}>
      <h3 id="leaderboard">Best scores</h3>
      {/* Not a <select>: the system draws its open list, so it can't have our look. */}
      <fieldset className={styles.modes} aria-label="Show best scores for">
        {GAME_MODES.map((option) => (
          <label key={option} className={styles.mode} title={MODE_TEXTS[option].name}>
            <ModeBadge mode={option} isScene />
            <input
              type="radio"
              name="leaderboard"
              aria-label={MODE_TEXTS[option].name}
              checked={option === mode}
              onChange={() => setMode(option)}
            />
          </label>
        ))}
      </fieldset>
      <p className={styles.picked}>{MODE_TEXTS[mode].name}</p>
      {entries.length === 0 && (
        <div className={styles.empty}>
          <span className={styles.rabbit}>
            <AnimalPicture kind="O" x={0} y={0} rotation={0} />
          </span>
          <p className={cardStyles.note}>No scores yet. Play a round in this mode to set the first one!</p>
        </div>
      )}
      {entries.length > 0 && (
        <ol className={styles.entries} aria-labelledby="leaderboard">
          {entries.map(({ name, score }, index) => (
            // A name can appear several times, and entries never move without the list changing.
            <li key={index}>
              <span className={styles.name}>{name}</span> <span>{isRace(mode) ? `${score.toFixed(1)} s` : score}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
