import type { ReactNode } from 'react'
import { BOARD_HEIGHT } from '../shared/board.ts'
import { Opponent } from './Opponent.tsx'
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

/** The list that both kinds of opponents are shown in. */
export const OpponentList = ({ children }: { children: ReactNode }) => (
  <ul className={styles.opponents} aria-label="Opponents">
    {children}
  </ul>
)

/** Each opponent's name, spectrum and score. */
export const Opponents = () => {
  const opponents = useAppSelector((state) => state.opponents)
  const room = useAppSelector((state) => state.room.room)
  if (opponents.length === 0) return null

  const isOut = (name: string) =>
    room?.isRunning && room.players.some((player) => player.name === name && !player.isPlaying)

  return (
    <OpponentList>
      {opponents.map(({ name, spectrum, score }) => (
        <Opponent key={name} name={name} isOut={isOut(name)} status={`${score} points`}>
          <Spectrum name={name} heights={spectrum} />
        </Opponent>
      ))}
    </OpponentList>
  )
}
