import type { PieceKind } from '../shared/pieces.ts'
import type { GameMode } from '../shared/protocol.ts'
import { AnimalPicture } from './AnimalPicture.tsx'
import styles from './ModeBadge.module.css'

type Mascot = Readonly<{ kind: PieceKind; x: number; y: number; rotation: number }>

/** An animal that fits the mode, placed in the middle of 4 by 4 squares. */
const MASCOTS: Readonly<Record<GameMode, Mascot>> = {
  classic: { kind: 'T', x: 0.5, y: 1, rotation: 0 },
  // Faded by the CSS.
  invisible: { kind: 'O', x: 1, y: 1, rotation: 0 },
  // The elephant is the heaviest, and the giraffe is the tallest.
  gravity: { kind: 'J', x: 0.5, y: 1, rotation: 0 },
  towers: { kind: 'L', x: 0.5, y: 1, rotation: 0 },
}

type Props = Readonly<{
  mode: GameMode
  /** Fills the element around it, instead of being a small square. */
  isScene?: boolean
}>

/** A picture of a mode, in that mode's own look. Always next to the mode's name. */
export const ModeBadge = ({ mode, isScene = false }: Props) => (
  <span className={isScene ? styles.scene : styles.badge} data-mode={mode} aria-hidden="true">
    <span className={styles.stage}>
      <AnimalPicture {...MASCOTS[mode]} />
    </span>
  </span>
)
