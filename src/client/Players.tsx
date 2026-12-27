import { PIECE_KINDS, spawnPiece } from '../shared/pieces.ts'
import { AnimalPicture } from './AnimalPicture.tsx'
import cardStyles from './Card.module.css'
import styles from './Players.module.css'
import { useAppSelector } from './store.ts'

/** Everybody in the room, each with an animal. The animal only depends on the place in the list. */
export const Players = () => {
  const { request, room } = useAppSelector((state) => state.room)
  if (!room) return null

  return (
    <section className={cardStyles.card}>
      <h3 id="players">Players</h3>
      <ul className={styles.players} aria-labelledby="players">
        {room.players.map(({ name }, index) => {
          const kind = PIECE_KINDS[index % PIECE_KINDS.length]!
          const { x, y } = spawnPiece(kind, 4)
          return (
            <li key={name} className={styles.player}>
              <span className={styles.avatar}>
                {/* The I is only one square high, so it goes half a square lower. */}
                <AnimalPicture kind={kind} x={x} y={kind === 'I' ? y + 0.5 : y} rotation={0} />
              </span>
              <span>
                {name}
                {name === room.host && ' (host)'}
                {name === request?.player && ' (you)'}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
