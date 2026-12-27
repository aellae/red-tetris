import { useEffect } from 'react'
import { useParams } from 'react-router'
import type { JoinRefusal } from '../shared/protocol.ts'
import { enterRoom, leaveRoom, requestJoin } from './actions.ts'
import { Field } from './Field.tsx'
import { HostControls } from './HostControls.tsx'
import { KeyLegend } from './KeyLegend.tsx'
import { Leaderboard } from './Leaderboard.tsx'
import { MODE_TEXTS } from './modes.ts'
import { Opponents } from './Opponents.tsx'
import styles from './Room.module.css'
import { useAppDispatch, useAppSelector } from './store.ts'
import { TowerField } from './TowerField.tsx'
import { TowerOpponents } from './TowerOpponents.tsx'

const REFUSALS: Readonly<Record<JoinRefusal, string>> = {
  'invalid-name': 'Room and player names take 1 to 16 letters, digits, hyphens or underscores.',
  'name-taken': 'Someone in this room already has that name.',
  'already-running': 'A game is running. You can join when it ends.',
  'already-joined': 'You are already in a room.',
  'room-full': 'This room is full.',
  'server-full': 'There are too many rooms open. Try again later, or join an existing one.',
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
  const { request, room, result } = useAppSelector((state) => state.room)
  if (!room) return null
  const isHost = room.host === request?.player
  const isPlaying = room.players.some((p) => p.name === request?.player && p.isPlaying)

  return (
    <div className={styles.lobby}>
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
      {result && result.seconds !== null && <p>Time: {result.seconds.toFixed(1)} s</p>}
      {room.isRunning && !isPlaying && <p>You’re out! Waiting for the round to end</p>}
      {room.isRunning && <p>Mode: {MODE_TEXTS[room.mode].name}</p>}
      {!room.isRunning && isHost && (
        <HostControls lastMode={room.mode} isRestart={result !== null} />
      )}
      {!room.isRunning && !isHost && <p>Waiting for {room.host} to start</p>}
      <KeyLegend />
      {!room.isRunning && <Leaderboard />}
    </div>
  )
}

export const Room = () => {
  const { room = '', player = '' } = useParams()
  const dispatch = useAppDispatch()
  const { status, refusal } = useAppSelector((state) => state.room)
  const isTowers = useAppSelector((state) => state.room.room?.mode === 'towers')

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
      {status === 'joined' && (
        <div className={styles.columns}>
          {isTowers ? <TowerField /> : <Field />}
          {isTowers ? <TowerOpponents /> : <Opponents />}
          <Lobby />
        </div>
      )}
    </section>
  )
}
