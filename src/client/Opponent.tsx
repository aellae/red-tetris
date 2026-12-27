import type { CSSProperties, ReactNode } from 'react'
import { animalOf } from './animals.ts'
import { Avatar } from './Avatar.tsx'
import styles from './Opponents.module.css'
import { useAppSelector } from './store.ts'

/** Always the same list, because a new one would make the selector update without a change. */
const NOBODY: readonly { name: string }[] = []

type Props = Readonly<{
  name: string
  status: string
  isOut?: boolean
  /** The spectrum or the height, drawn in the colour of the opponent's animal. */
  children: ReactNode
}>

/** One opponent, with the same animal as in the list of players. */
export const Opponent = ({ name, status, isOut = false, children }: Props) => {
  const players = useAppSelector((state) => state.room.room?.players ?? NOBODY)
  const kind = animalOf(players, name)

  return (
    <li
      className={isOut ? `${styles.opponent} ${styles.out}` : styles.opponent}
      style={{ '--fill': `var(--fill-${kind})` } as CSSProperties}
    >
      {children}
      <Avatar kind={kind} />
      <p className={styles.name}>
        {name}
        {isOut && ' (out)'}
      </p>
      <p className={styles.score}>{status}</p>
    </li>
  )
}
