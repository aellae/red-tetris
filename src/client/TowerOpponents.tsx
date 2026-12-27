import { TARGET_HEIGHT } from '../shared/towers.ts'
import { Opponent } from './Opponent.tsx'
import { OpponentList } from './Opponents.tsx'
import styles from './Opponents.module.css'
import { useAppSelector } from './store.ts'

/** Each opponent's name and how close their tower is to the line. */
export const TowerOpponents = () => {
  const opponents = useAppSelector((state) => state.tower.opponents)
  if (opponents.length === 0) return null

  return (
    <OpponentList>
      {opponents.map(({ name, height, isHolding }) => (
        <Opponent key={name} name={name} status={isHolding ? 'Holding!' : height.toFixed(1)}>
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
        </Opponent>
      ))}
    </OpponentList>
  )
}
