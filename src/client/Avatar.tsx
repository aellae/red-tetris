import { type PieceKind, spawnPiece } from '../shared/pieces.ts'
import { AnimalPicture } from './AnimalPicture.tsx'
import styles from './Avatar.module.css'

/** A player's animal, small enough to stand next to their name. */
export const Avatar = ({ kind }: { kind: PieceKind }) => {
  const { x, y } = spawnPiece(kind, 4)
  return (
    <span className={styles.avatar}>
      {/* The I is only one square high, so it goes half a square lower. */}
      <AnimalPicture kind={kind} x={x} y={kind === 'I' ? y + 0.5 : y} rotation={0} />
    </span>
  )
}
