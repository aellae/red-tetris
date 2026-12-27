import { AnimalPicture } from './AnimalPicture.tsx'
import cardStyles from './Card.module.css'
import styles from './Leaderboard.module.css'
import { useAppSelector } from './store.ts'

/** The best scores of all rooms. */
export const Leaderboard = () => {
  const entries = useAppSelector((state) => state.leaderboard)

  return (
    <section className={cardStyles.card}>
      <h3 id="leaderboard">Best scores</h3>
      {entries.length === 0 && (
        <div className={styles.empty}>
          <span className={styles.rabbit}>
            <AnimalPicture kind="O" x={0} y={0} rotation={0} />
          </span>
          <p>No scores yet. Play a classic round to set the first one!</p>
        </div>
      )}
      {entries.length > 0 && (
        <ol className={styles.entries} aria-labelledby="leaderboard">
          {entries.map(({ name, score }, index) => (
            // A name can appear several times, and entries never move without the list changing.
            <li key={index}>
              <span className={styles.name}>{name}</span> <span>{score}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
