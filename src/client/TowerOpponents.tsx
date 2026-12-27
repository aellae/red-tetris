import { TARGET_HEIGHT } from '../shared/towers.ts'
import styles from './Opponents.module.css'
import { useAppSelector } from './store.ts'

/** Each opponent's name and how close their tower is to the line. */
export const TowerOpponents = () => {
  const opponents = useAppSelector((state) => state.tower.opponents)
  if (opponents.length === 0) return null

  return (
    <ul className={styles.opponents} aria-label="Opponents">
      {opponents.map(({ name, height, isHolding }) => (
        <li key={name}>
          <div
            className={styles.meter}
            role="img"
            aria-label={`${name}: height ${height} of ${TARGET_HEIGHT}`}
          >
            <div
              className={styles.column}
              style={{ height: `${Math.min(1, height / TARGET_HEIGHT) * 100}%` }}
            />
          </div>
          <p className={styles.name}>{name}</p>
          <p className={styles.score}>{isHolding ? 'Holding!' : height.toFixed(1)}</p>
        </li>
      ))}
    </ul>
  )
}
