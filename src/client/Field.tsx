import styles from './Field.module.css'
import { Squares } from './Squares.tsx'
import { useAppSelector } from './store.ts'
import { useControls } from './useControls.ts'
import { boardView, previewView } from './view.ts'

/** The player's own board, next piece and score. */
export const Field = () => {
  const game = useAppSelector((state) => state.game)
  const isRunning = useAppSelector((state) => state.room.room?.isRunning ?? false)
  useControls(isRunning && Boolean(game?.piece))
  if (!game) return null

  return (
    <div className={styles.field}>
      <div className={styles.board}>
        <Squares label="Your board" {...boardView(game.board, game.piece)} />
      </div>
      <div className={styles.side}>
        <div className={styles.box}>
          <h3>Next</h3>
          <Squares label="Next piece" {...previewView(game.nextKind)} />
        </div>
        <div className={styles.box}>
          <h3 id="score">Score</h3>
          <p className={styles.score} aria-labelledby="score">
            {game.score}
          </p>
        </div>
      </div>
    </div>
  )
}
