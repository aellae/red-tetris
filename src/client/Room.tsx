import { useEffect } from 'react'
import { useParams } from 'react-router'
import type { JoinRefusal } from '../shared/protocol.ts'
import { enterRoom, leaveRoom, requestJoin, startGame } from './actions.ts'
import styles from './Room.module.css'
import { useAppDispatch, useAppSelector } from './store.ts'

const REFUSALS: Readonly<Record<JoinRefusal, string>> = {
  'invalid-name': 'Room and player names take 1 to 16 letters, digits, hyphens or underscores.',
  'name-taken': 'Someone in this room already has that name.',
  'already-running': 'A game is running. You can join when it ends.',
  'already-joined': 'You are already in a room.',
}

const Refusal = ({ reason }: { reason: JoinRefusal }) => {
  const dispatch = useAppDispatch()
  return (
    <>
      <p role="alert">{REFUSALS[reason]}</p>
      {reason !== 'invalid-name' && (
        <button type="button" onClick={() => dispatch(requestJoin())}>
          Try again
        </button>
      )}
    </>
  )
}

const Lobby = () => {
  const dispatch = useAppDispatch()
  const { request, room, result } = useAppSelector((state) => state.room)
  if (!room) return null
  const isHost = room.host === request?.player

  return (
    <>
      <ul className={styles.players} aria-label="Players">
        {room.players.map(({ name }) => (
          <li key={name}>
            {name}
            {name === room.host && ' (host)'}
            {name === request?.player && ' (you)'}
          </li>
        ))}
      </ul>
      {result && <p>{result.winner ? `${result.winner} wins!` : 'Game over'}</p>}
      {room.isRunning && <p>Game running</p>}
      {!room.isRunning && isHost && (
        <button type="button" onClick={() => dispatch(startGame())}>
          {result ? 'Play again' : 'Start'}
        </button>
      )}
      {!room.isRunning && !isHost && <p>Waiting for {room.host} to start</p>}
    </>
  )
}

export const Room = () => {
  const { room = '', player = '' } = useParams()
  const dispatch = useAppDispatch()
  const { status, refusal } = useAppSelector((state) => state.room)

  useEffect(() => {
    dispatch(enterRoom({ room, player }))
    return () => {
      dispatch(leaveRoom())
    }
  }, [dispatch, room, player])

  return (
    <section className={styles.room}>
      <h2>{room}</h2>
      {status === 'connecting' && <p role="status">Connecting…</p>}
      {refusal && <Refusal reason={refusal} />}
      {status === 'joined' && <Lobby />}
    </section>
  )
}
