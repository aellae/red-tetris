import { AnimalPicture } from './AnimalPicture.tsx'
import styles from './Squares.module.css'
import type { View } from './view.ts'

/** A grid of squares with the animals on top. Each square has a fixed place, so it is its key. */
export const Squares = ({ label, squares, animals }: View & Readonly<{ label: string }>) => (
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
    {animals.map(({ key, ...place }) => (
      <AnimalPicture key={key} {...place} />
    ))}
  </div>
)
