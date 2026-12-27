import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router'
import { NAME_PATTERN } from '../shared/protocol.ts'
import styles from './JoinForm.module.css'

const FIELDS = [
  { name: 'room', label: 'Room', missing: 'Enter a room.' },
  { name: 'player', label: 'Your name', missing: 'Enter your name.' },
] as const

type Errors = Readonly<Partial<Record<(typeof FIELDS)[number]['name'], string>>>

const INVALID = 'Use 1 to 16 letters, digits, hyphens or underscores.'

/** Only opens the room's URL: joining then works as if the player had typed it. */
export const JoinForm = () => {
  const navigate = useNavigate()
  const [errors, setErrors] = useState<Errors>({})

  // The browser checks the fields first, and only submits when they are valid. It reports each
  // invalid one here, and preventDefault hides its own message, so we show ours instead.
  const showError = (event: FormEvent<HTMLInputElement>, name: keyof Errors, missing: string) => {
    event.preventDefault()
    const input = event.currentTarget
    setErrors((current) => ({
      ...current,
      [name]: input.validity.valueMissing ? missing : INVALID,
    }))
    // Without its message, the browser no longer moves to the first invalid field either.
    if (input.form?.querySelector('input:invalid') === input) input.focus()
  }

  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const names = new FormData(event.currentTarget)
    const [room, player] = FIELDS.map(({ name }) => encodeURIComponent(String(names.get(name))))
    void navigate(`/${room}/${player}`)
  }

  return (
    <form className={styles.form} onSubmit={join}>
      {FIELDS.map(({ name, label, missing }) => (
        <div key={name} className={styles.field}>
          <label htmlFor={name}>{label}</label>
          <input
            id={name}
            name={name}
            required
            pattern={NAME_PATTERN}
            aria-invalid={errors[name] !== undefined}
            aria-describedby={errors[name] && `${name}-error`}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onInvalid={(event) => showError(event, name, missing)}
            onChange={() => setErrors((current) => ({ ...current, [name]: undefined }))}
          />
          {errors[name] && (
            <p id={`${name}-error`} className={styles.error}>
              {errors[name]}
            </p>
          )}
        </div>
      ))}
      <button type="submit">Join</button>
    </form>
  )
}
