import type { PieceKind } from '../shared/pieces.ts'
import cardStyles from './Card.module.css'
import styles from './Notice.module.css'
import { Perch } from './Perch.tsx'

type Props = Readonly<{
  role: 'status' | 'alert'
  kind: PieceKind
  text: string
  /** Something will happen by itself, so the animal keeps moving. */
  isWaiting?: boolean
}>

/** What the player sees instead of the room, while they are not in it. */
export const Notice = ({ role, kind, text, isWaiting = false }: Props) => (
  <div className={isWaiting ? `${styles.notice} ${styles.waiting}` : styles.notice}>
    <Perch kind={kind} />
    <p role={role} className={cardStyles.card}>
      {text}
    </p>
  </div>
)
