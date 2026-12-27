import styles from './Field.module.css'
import { Overlay } from './Overlay.tsx'
import { Pile } from './Pile.tsx'
import { Squares } from './Squares.tsx'
import { useAppSelector } from './store.ts'
import { TouchControls } from './TouchControls.tsx'
import { useControls } from './useControls.ts'
import { boardView, previewView } from './view.ts'

/** The player's own board, next piece and score. */
export const Field = () => {
  const game = useAppSelector((state) => state.game)
  const isRunning = useAppSelector((state) => state.room.room?.isRunning ?? false)
  const mode = useAppSelector((state) => state.room.room?.mode)
  const hasResult = useAppSelector((state) => state.room.result !== null)
  const isPlaying = isRunning && Boolean(game?.piece)
  useControls(isPlaying)
  // In invisible mode the page doesn't know the landed blocks, so the guide would be wrong.
  const hasGuide = isPlaying && mode !== 'invisible'
  if (!game) return null
  // Before the first round. Afterwards the board shows how the last round ended.
  const isWaiting = !isRunning && !hasResult && game.board.flat().every((cell) => cell === null)

  return (
    <div className={styles.field}>
      <div className={styles.board}>
        <Squares label="Your board" {...boardView(game.board, game.piece, hasGuide)} />
        {isWaiting && (
          <div className={styles.waiting}>
            <Pile side="left" />
          </div>
        )}
        <Overlay />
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
      {isPlaying && <TouchControls />}
    </div>
  )
}
