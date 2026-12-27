import { Route, Routes } from 'react-router'
import styles from './App.module.css'
import { Home } from './Home.tsx'
import { Room } from './Room.tsx'
import { useAppSelector } from './store.ts'
import { Title } from './Title.tsx'

export const App = () => {
  // Undefined outside a room, which gives the classic look.
  const mode = useAppSelector((state) => state.room.room?.mode)

  return (
    <main className={styles.page} data-mode={mode}>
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
}
