import type { CSSProperties } from 'react'
import { boxSize } from '../shared/pieces.ts'
import { ANIMALS } from './animals.ts'
import styles from './Squares.module.css'
import type { Animal, View } from './view.ts'

const Picture = ({ kind, rotation, x, y }: Animal) => (
  <img
    className={styles.animal}
    src={ANIMALS[kind]}
    alt=""
    data-animal={kind}
    style={{ '--x': x, '--y': y, '--size': boxSize(kind), '--rotation': rotation } as CSSProperties}
  />
)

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
    {animals.map((animal) => (
      <Picture {...animal} key={animal.key} />
    ))}
  </div>
)
