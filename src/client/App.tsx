import { Route, Routes, useParams } from 'react-router'
import styles from './App.module.css'
import { useAppSelector } from './store.ts'

const Home = () => (
  <p>
    Open <code>/room/player_name</code> to join a game.
  </p>
)

const Room = () => {
  const { room, player } = useParams()
  const online = useAppSelector((state) => state.connection.online)
  return (
    <>
      <p>
        Room <strong>{room}</strong>, playing as <strong>{player}</strong>
      </p>
      <p role="status">{online ? 'Connected' : 'Connecting…'}</p>
    </>
  )
}

export const App = () => (
  <main className={styles.page}>
    <h1>Red Tetris</h1>
    <Routes>
      <Route path="/:room/:player" element={<Room />} />
      <Route path="*" element={<Home />} />
    </Routes>
  </main>
)
