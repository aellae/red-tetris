import type { CSSProperties } from 'react'
import { type PieceKind, boxSize } from '../shared/pieces.ts'
import styles from './AnimalPicture.module.css'
import { ANIMALS } from './animals.ts'

type Props = Readonly<{
  kind: PieceKind
  /** Top-left corner of the box the piece turns in, in squares. */
  x: number
  y: number
  /** In quarter turns, not necessarily whole ones. */
  rotation: number
  isSmooth?: boolean
}>

export const AnimalPicture = ({ kind, rotation, x, y, isSmooth = false }: Props) => (
  <img
    className={isSmooth ? `${styles.animal} ${styles.smooth}` : styles.animal}
    src={ANIMALS[kind]}
    alt=""
    data-animal={kind}
    style={{ '--x': x, '--y': y, '--size': boxSize(kind), '--rotation': rotation } as CSSProperties}
  />
)
