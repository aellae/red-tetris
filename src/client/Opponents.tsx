import { BOARD_HEIGHT } from '../shared/board.ts'
import styles from './Opponents.module.css'
import { useAppSelector } from './store.ts'

const Spectrum = ({ name, heights }: { name: string; heights: readonly number[] }) => (
  <div
    className={styles.spectrum}
    role="img"
    aria-label={`${name}: column heights ${heights.join(', ')}`}
  >
    {heights.map((height, column) => (
      <div
        key={column}
        className={styles.column}
        style={{ height: `${(height / BOARD_HEIGHT) * 100}%` }}
      />
    ))}
  </div>
)

/** Each opponent's name, spectrum and score. */
export const Opponents = () => {
  const opponents = useAppSelector((state) => state.opponents)
  const room = useAppSelector((state) => state.room.room)
  if (opponents.length === 0) return null

  const isOut = (name: string) =>
    room?.isRunning && room.players.some((player) => player.name === name && !player.isPlaying)

  return (
    <ul className={styles.opponents} aria-label="Opponents">
      {opponents.map(({ name, spectrum, score }) => (
        <li key={name} className={isOut(name) ? styles.out : undefined}>
          <Spectrum name={name} heights={spectrum} />
          <p className={styles.name}>
            {name}
            {isOut(name) && ' (out)'}
          </p>
          <p className={styles.score}>{score} points</p>
        </li>
      ))}
    </ul>
  )
}
