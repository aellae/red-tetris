import type { CSSProperties } from 'react'
import { AnimalPicture } from './AnimalPicture.tsx'
import styles from './Pile.module.css'
import { PILES, PILE_HEIGHT, PILE_WIDTH } from './piles.ts'

const SIZE = { '--width': PILE_WIDTH, '--height': PILE_HEIGHT } as CSSProperties

/** A heap of animals as wide as a board, for places that would otherwise be empty. */
export const Pile = ({ side }: { side: keyof typeof PILES }) => (
  <div className={styles.pile} style={SIZE} aria-hidden="true">
    {PILES[side].map((piece) => (
      <AnimalPicture key={piece.kind} {...piece} />
    ))}
  </div>
)
