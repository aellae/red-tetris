import { useEffect } from 'react'
import { openConnection, leaveRoom } from './actions.ts'
import { JoinForm } from './JoinForm.tsx'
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
      <JoinForm />
      <p>
        Or go to <code>/room/player_name</code>
      </p>
      <Leaderboard />
    </>
  )
}
