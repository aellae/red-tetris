import { Route, Routes } from 'react-router'
import styles from './App.module.css'
import { Home } from './Home.tsx'
import { Room } from './Room.tsx'

export const App = () => (
  <main className={styles.page}>
    <h1>Red Tetris</h1>
    <Routes>
      <Route path="/:room/:player" element={<Room />} />
      <Route path="*" element={<Home />} />
    </Routes>
  </main>
)
