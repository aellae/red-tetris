import styles from './Field.module.css'
import { Squares } from './Squares.tsx'
import { useAppSelector } from './store.ts'
import { useControls } from './useControls.ts'
import { boardSquares, previewSquares } from './view.ts'

/** The player's own board and next piece. */
export const Field = () => {
  const game = useAppSelector((state) => state.game)
  const isRunning = useAppSelector((state) => state.room.room?.isRunning ?? false)
  useControls(isRunning && Boolean(game?.piece))
  if (!game) return null

  return (
    <div className={styles.field}>
      <div className={styles.board}>
        <Squares label="Your board" squares={boardSquares(game.board, game.piece)} />
      </div>
      <div className={styles.next}>
        <h3>Next</h3>
        <Squares label="Next piece" squares={previewSquares(game.nextKind)} />
      </div>
    </div>
  )
}
