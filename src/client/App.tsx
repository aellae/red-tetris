import { Navigate, Route, Routes, useParams } from 'react-router'
import styles from './App.module.css'
import { Home } from './Home.tsx'
import { Room } from './Room.tsx'
import { useAppSelector } from './store.ts'
import { Title } from './Title.tsx'

/** `/pond` has no player name, so it opens the form with the room filled in, like an invitation. */
const RoomWithoutName = () => {
  const { room = '' } = useParams()
  return <Navigate to={`/?room=${encodeURIComponent(room)}`} replace />
}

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
        <Route path="/:room" element={<RoomWithoutName />} />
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
