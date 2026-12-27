import { useEffect } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { HOST_IDLE_MS, type JoinRefusal } from '../shared/protocol.ts'
import { enterRoom, leaveRoom, requestJoin } from './actions.ts'
import cardStyles from './Card.module.css'
import { Field } from './Field.tsx'
import { HostControls } from './HostControls.tsx'
import { Invite } from './Invite.tsx'
import { KeyLegend } from './KeyLegend.tsx'
import { Leaderboard } from './Leaderboard.tsx'
import { ModePicker } from './ModePicker.tsx'
import { MODE_TEXTS } from './modes.ts'
import { Opponents } from './Opponents.tsx'
import { Players } from './Players.tsx'
import styles from './Room.module.css'
import { useAppDispatch, useAppSelector } from './store.ts'
import { TowerField } from './TowerField.tsx'
import { TowerOpponents } from './TowerOpponents.tsx'

/** What the join form passes along with the URL. */
export type OpenedFromForm = Readonly<{ isPublic: boolean }>

const REFUSALS: Readonly<Record<JoinRefusal, string>> = {
  'invalid-name': 'Room and player names take 1 to 16 letters, digits, hyphens or underscores.',
  'name-taken': 'Someone in this room already has that name.',
  'already-running': 'A game is running. You will join by yourself when it ends.',
  'already-joined': 'You are already in a room.',
  'room-full': 'This room is full.',
  'server-full': 'There are too many rooms open. Try again later, or join an existing one.',
}

const OWN_GHOST =
  'Your lost connection still holds your name. You will rejoin by yourself in a few seconds.'

/** How long to wait before asking again, when a refusal will pass by itself. */
export const RETRY_MS = 2000

const Refusal = ({ reason }: { reason: JoinRefusal }) => {
  const dispatch = useAppDispatch()
  const { refusals, wasJoined } = useAppSelector((state) => state.room)
  // After a lost connection, the name is usually held by this player's own old connection.
  const isOwnGhost = reason === 'name-taken' && wasJoined
  const retries = reason === 'already-running' || isOwnGhost

  // Planned after each answer and not at fixed times, so there is never more than one request
  // on its way. A second one would be refused with "already joined".
  useEffect(() => {
    if (!retries) return
    const timer = window.setTimeout(() => dispatch(requestJoin()), RETRY_MS)
    return () => window.clearTimeout(timer)
  }, [dispatch, retries, refusals])

  return (
    <>
      <p role="alert" className={`${cardStyles.card} ${cardStyles.error}`}>
        {isOwnGhost ? OWN_GHOST : REFUSALS[reason]}
      </p>
      {reason !== 'invalid-name' && !retries && (
        <button type="button" onClick={() => dispatch(requestJoin())}>
          Try again
        </button>
      )}
    </>
  )
}

const Lobby = () => {
  const { request, room, result, nextMode } = useAppSelector((state) => state.room)
  if (!room) return null
  const isHost = room.host === request?.player
  const isPlaying = room.players.some((p) => p.name === request?.player && p.isPlaying)

  return (
    <div className={styles.lobby}>
      <div className={styles.people}>
        <Players />
        {!room.isRunning && <Invite isPublic={room.isPublic} />}
        <KeyLegend />
      </div>
      <div className={styles.panel}>
        {(result || room.isRunning) && (
          <section className={cardStyles.card}>
            {result && (
              <p className={styles.result}>
                {result.winner ? `${result.winner} wins!` : 'Game over'}
              </p>
            )}
            {result && result.seconds !== null && <p>Time: {result.seconds.toFixed(1)} s</p>}
            {room.isRunning && !isPlaying && <p>You’re out! Waiting for the round to end</p>}
            {room.isRunning && <p>Mode: {MODE_TEXTS[room.mode].name}</p>}
            {room.isRunning && <p>{MODE_TEXTS[room.mode].description}</p>}
          </section>
        )}
        {!room.isRunning && isHost && nextMode && <HostControls mode={nextMode} />}
        {!room.isRunning && !isHost && (
          <p className={cardStyles.card}>Waiting for {room.host} to start</p>
        )}
        {!room.isRunning && room.players.length > 1 && (
          <p className={cardStyles.card}>
            A host who doesn’t start within {HOST_IDLE_MS / 1000} seconds passes the role on
          </p>
        )}
        {!room.isRunning && <Leaderboard initialMode={room.mode} />}
      </div>
    </div>
  )
}

/** The player's own field, with the opponents. A host who has yet to pick a mode does that first. */
const Centre = () => {
  const { request, room, nextMode } = useAppSelector((state) => state.room)
  if (!room) return null
  const isChoosing = !room.isRunning && room.host === request?.player && nextMode === null
  if (isChoosing) return <ModePicker />
  const isTowers = room.mode === 'towers'

  return (
    <>
      {isTowers ? <TowerField /> : <Field />}
      {isTowers ? <TowerOpponents /> : <Opponents />}
    </>
  )
}

export const Room = () => {
  const { room = '', player = '' } = useParams()
  // Set by the form on the home page. The browser keeps it when the page is reloaded.
  const isPublic = (useLocation().state as OpenedFromForm | null)?.isPublic === true
  const dispatch = useAppDispatch()
  const { status, refusal } = useAppSelector((state) => state.room)

  useEffect(() => {
    dispatch(enterRoom({ room, player, isPublic }))
    return () => {
      dispatch(leaveRoom())
    }
  }, [dispatch, room, player, isPublic])

  return (
    <section className={styles.room}>
      <header className={styles.header}>
        {/* A link and not a button: Space would press a focused button, and it is also hard drop. */}
        <Link to="/" className={styles.home}>
          Home
        </Link>
        <h2>{room}</h2>
      </header>
      {status === 'connecting' && (
        <p role="status" className={cardStyles.card}>
          Connecting…
        </p>
      )}
      {refusal && <Refusal reason={refusal} />}
      {status === 'joined' && (
        <div className={styles.columns}>
          <Centre />
          <Lobby />
        </div>
      )}
    </section>
  )
}
