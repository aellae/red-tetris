import { useEffect } from 'react'
import { GAME_MODES } from '../shared/protocol.ts'
import { openConnection, leaveRoom } from './actions.ts'
import cardStyles from './Card.module.css'
import styles from './Home.module.css'
import { JoinForm } from './JoinForm.tsx'
import { Leaderboard } from './Leaderboard.tsx'
import { ModeBadge } from './ModeBadge.tsx'
import { MODE_TEXTS } from './modes.ts'
import { Pile } from './Pile.tsx'
import { Perch } from './Perch.tsx'
import { useAppDispatch } from './store.ts'

export const Home = () => {
  const dispatch = useAppDispatch()

  useEffect(() => {
    dispatch(openConnection())
    return () => {
      dispatch(leaveRoom())
    }
  }, [dispatch])

  return (
    <>
      <div className={styles.cards}>
        <section className={`${cardStyles.card} ${styles.about}`}>
          <h2>Game modes</h2>
          <dl className={styles.modes}>
            {GAME_MODES.map((mode) => (
              <div key={mode} className={styles.mode}>
                <dt>
                  <ModeBadge mode={mode} isScene />
                  <span>{MODE_TEXTS[mode].name}</span>
                </dt>
                <dd>{MODE_TEXTS[mode].description}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className={`${cardStyles.card} ${styles.join}`}>
          <Perch kind="T" />
          <h2>Play</h2>
          <JoinForm />
          <p className={styles.hint}>
            Or go to <code>/room/player_name</code>
          </p>
        </section>
        <Leaderboard />
      </div>
      <div className={styles.scene}>
        <Pile side="left" />
        <Pile side="right" />
      </div>
    </>
  )
}
