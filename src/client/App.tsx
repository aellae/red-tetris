import { Route, Routes } from 'react-router'
import styles from './App.module.css'
import { Home } from './Home.tsx'
import { Room } from './Room.tsx'
import { Title } from './Title.tsx'

export const App = () => (
  <main className={styles.page}>
    <Routes>
      <Route
        path="/:room/:player"
        element={
          <>
            <Title />
            <Room />
          </>
        }
      />
      <Route
        path="*"
        element={
          <>
            <Title isLarge />
            <Home />
          </>
        }
      />
    </Routes>
  </main>
)
