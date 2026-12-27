import { animalOf } from './animals.ts'
import { Avatar } from './Avatar.tsx'
import cardStyles from './Card.module.css'
import styles from './Players.module.css'
import { useAppSelector } from './store.ts'

/** Everybody in the room, each with an animal. */
export const Players = () => {
  const { request, room } = useAppSelector((state) => state.room)
  if (!room) return null

  return (
    <section className={cardStyles.card}>
      <h3 id="players">Players</h3>
      <ul className={styles.players} aria-labelledby="players">
        {room.players.map(({ name }) => (
          <li key={name} className={styles.player}>
            <Avatar kind={animalOf(room.players, name)} />
            <span>
              {name}
              {name === room.host && <> <span className={styles.tag}>host</span></>}
              {name === request?.player && <> <span className={styles.tag}>you</span></>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
