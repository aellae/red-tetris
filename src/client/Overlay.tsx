import { animalOf } from './animals.ts'
import styles from './Overlay.module.css'
import { Perch } from './Perch.tsx'
import { StartButton } from './StartButton.tsx'
import { useAppSelector } from './store.ts'

/** What lies over the middle of the field: how the round went, and the button to start one. */
export const Overlay = () => {
  const { request, room, result } = useAppSelector((state) => state.room)
  if (!room) return null
  const isOut =
    room.isRunning && !room.players.some((p) => p.name === request?.player && p.isPlaying)

  return (
    <div className={styles.overlay}>
      {result && (
        <div className={styles.sign}>
          {result.winner && <Perch kind={animalOf(room.players, result.winner)} />}
          <p className={styles.result}>
            {result.winner ? `${result.winner} wins!` : 'Game over'}
          </p>
          {result.seconds !== null && <p>Time: {result.seconds.toFixed(1)} s</p>}
        </div>
      )}
      {isOut && <p className={styles.sign}>You’re out! Waiting for the round to end</p>}
      <StartButton />
    </div>
  )
}
