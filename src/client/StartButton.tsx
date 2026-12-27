import { startGame } from './actions.ts'
import styles from './StartButton.module.css'
import { useAppDispatch, useAppSelector } from './store.ts'

/** Lies over the middle of the field, for a host who has picked a mode. */
export const StartButton = () => {
  const dispatch = useAppDispatch()
  const { request, room, result, nextMode } = useAppSelector((state) => state.room)
  if (!room || room.isRunning || room.host !== request?.player || !nextMode) return null

  return (
    <button type="button" className={styles.start} onClick={() => dispatch(startGame(nextMode))}>
      {result ? 'Play again' : 'Start'}
    </button>
  )
}
