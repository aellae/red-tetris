import type { RoomSummary } from '../shared/protocol.ts'
import styles from './PublicRooms.module.css'
import { useAppSelector } from './store.ts'

const statusOf = ({ players, isRunning, isFull }: RoomSummary) => {
  if (isRunning) return 'Game running'
  if (isFull) return 'Full'
  return players === 1 ? '1 player' : `${players} players`
}

/** The rooms anyone can join. Rooms with a running game stay listed, but have to be waited for. */
export const PublicRooms = ({ onJoin }: { onJoin: (room: string) => void }) => {
  const rooms = useAppSelector((state) => state.rooms)

  return (
    <div className={styles.section}>
      <h3 id="public-rooms">Public rooms</h3>
      {rooms.length === 0 && <p className={styles.status}>None open right now.</p>}
      {rooms.length > 0 && (
        <ul className={styles.rooms} aria-labelledby="public-rooms">
          {rooms.map((room) => (
            <li key={room.name} className={styles.room}>
              <span>
                <strong className={styles.name}>{room.name}</strong>{' '}
                <span className={styles.status}>{statusOf(room)}</span>
              </span>
              <button
                type="button"
                aria-label={`Join ${room.name}`}
                disabled={room.isRunning || room.isFull}
                onClick={() => onJoin(room.name)}
              >
                Join
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
