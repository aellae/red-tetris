import styles from './Leaderboard.module.css'
import { useAppSelector } from './store.ts'

/** The best scores of all rooms. */
export const Leaderboard = () => {
  const entries = useAppSelector((state) => state.leaderboard)
  if (entries.length === 0) return null

  return (
    <section className={styles.leaderboard}>
      <h3 id="leaderboard">Best scores</h3>
      <ol className={styles.entries} aria-labelledby="leaderboard">
        {entries.map(({ name, score }, index) => (
          // A name can appear several times, and entries never move without the list changing.
          <li key={index}>
            <span className={styles.name}>{name}</span> <span>{score}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
