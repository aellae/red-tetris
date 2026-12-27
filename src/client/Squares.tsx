import styles from './Squares.module.css'
import type { Square } from './view.ts'

type Props = Readonly<{ label: string; squares: readonly (readonly Square[])[] }>

/** A grid of coloured squares. Each has a fixed place, so its position is a stable key. */
export const Squares = ({ label, squares }: Props) => (
  <div
    className={styles.grid}
    role="img"
    aria-label={label}
    style={{ gridTemplateColumns: `repeat(${squares[0]?.length ?? 0}, var(--square))` }}
  >
    {squares.flatMap((row, y) =>
      row.map((square, x) => (
        <div key={`${x},${y}`} className={styles.square} data-square={square ?? undefined} />
      )),
    )}
  </div>
)
