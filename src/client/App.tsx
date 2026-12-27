import { Route, Routes } from 'react-router'
import styles from './App.module.css'
import { Room } from './Room.tsx'

const Home = () => (
  <p>
    Open <code>/room/player_name</code> to join a game.
  </p>
)

export const App = () => (
  <main className={styles.page}>
    <h1>Red Tetris</h1>
    <Routes>
      <Route path="/:room/:player" element={<Room />} />
      <Route path="*" element={<Home />} />
    </Routes>
  </main>
)
