import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { NAME_PATTERN } from '../shared/protocol.ts'
import styles from './JoinForm.module.css'

const FIELDS = [
  { name: 'room', label: 'Room' },
  { name: 'player', label: 'Your name' },
] as const

/** Only opens the room's URL: joining then works as if the player had typed it. */
export const JoinForm = () => {
  const navigate = useNavigate()

  // The browser checks the fields first, and only submits when they are valid.
  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const names = new FormData(event.currentTarget)
    const [room, player] = FIELDS.map(({ name }) => encodeURIComponent(String(names.get(name))))
    void navigate(`/${room}/${player}`)
  }

  return (
    <form className={styles.form} onSubmit={join}>
      {FIELDS.map(({ name, label }) => (
        <label key={name} className={styles.field}>
          {label}
          <input
            name={name}
            required
            pattern={NAME_PATTERN}
            title="1 to 16 letters, digits, hyphens or underscores"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </label>
      ))}
      <button type="submit">Join</button>
    </form>
  )
}
