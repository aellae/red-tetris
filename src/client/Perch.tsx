import type { CSSProperties } from 'react'
import { boxSize, type PieceKind } from '../shared/pieces.ts'
import { AnimalPicture } from './AnimalPicture.tsx'
import styles from './Perch.module.css'

/** An animal that sits on the top edge of the card around it. Decoration only. */
export const Perch = ({ kind }: { kind: PieceKind }) => (
  <span
    className={styles.perch}
    style={{ '--width': boxSize(kind) } as CSSProperties}
    aria-hidden="true"
  >
    <AnimalPicture kind={kind} x={0} y={0} rotation={0} />
  </span>
)
