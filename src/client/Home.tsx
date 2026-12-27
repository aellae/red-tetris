import { useEffect } from 'react'
import { openConnection, leaveRoom } from './actions.ts'
import { Leaderboard } from './Leaderboard.tsx'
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
      <p>
        Open <code>/room/player_name</code> to join a game.
      </p>
      <Leaderboard />
    </>
  )
}
