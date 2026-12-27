import { type FormEvent, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { NAME_PATTERN } from '../shared/protocol.ts'
import styles from './JoinForm.module.css'
import { PublicRooms } from './PublicRooms.tsx'
import { RadioOption } from './RadioOption.tsx'
import type { OpenedFromForm } from './Room.tsx'
import { loadName, saveName } from './savedName.ts'

const FIELDS = [
  { name: 'room', label: 'Room', missing: 'Enter a room.' },
  { name: 'player', label: 'Your name', missing: 'Enter your name.' },
] as const

type FieldName = (typeof FIELDS)[number]['name']
type Errors = Readonly<Partial<Record<FieldName, string>>>

const INVALID = 'Use 1 to 16 letters, digits, hyphens or underscores.'

/** Only opens the room's URL: joining then works as if the player had typed it. */
export const JoinForm = () => {
  const navigate = useNavigate()
  // Set by the link that players share from their room.
  const invitedTo = useSearchParams()[0].get('room') ?? ''
  const [values, setValues] = useState(() => ({ room: invitedTo, player: loadName() }))
  const [isPublic, setIsPublic] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const playerInput = useRef<HTMLInputElement>(null)

  // The browser checks the fields first, and only submits when they are valid. It reports each
  // invalid one here, and preventDefault hides its own message, so we show ours instead.
  const showError = (event: FormEvent<HTMLInputElement>, name: FieldName, missing: string) => {
    event.preventDefault()
    const input = event.currentTarget
    setErrors((current) => ({
      ...current,
      [name]: input.validity.valueMissing ? missing : INVALID,
    }))
    // Without its message, the browser no longer moves to the first invalid field either.
    if (input.form?.querySelector('input:invalid') === input) input.focus()
  }

  const change = (name: FieldName, value: string) => {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  const open = (room: string, state: OpenedFromForm) => {
    saveName(values.player)
    const path = [room, values.player].map(encodeURIComponent).join('/')
    void navigate(`/${path}`, { state })
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    open(values.room, { isPublic })
  }

  /** Without a valid name yet, this fills in the room and asks for the name. */
  const joinListed = (room: string) => {
    change('room', room)
    if (playerInput.current?.checkValidity()) open(room, { isPublic: true })
    else playerInput.current?.focus()
  }

  return (
    <>
      <form className={styles.form} onSubmit={submit}>
        {FIELDS.map(({ name, label, missing }) => (
          <div key={name} className={styles.field}>
            <label htmlFor={name}>{label}</label>
            <input
              id={name}
              name={name}
              ref={name === 'player' ? playerInput : undefined}
              required
              pattern={NAME_PATTERN}
              value={values[name]}
              autoFocus={name === 'player' && invitedTo !== ''}
              aria-invalid={errors[name] !== undefined}
              aria-describedby={errors[name] && `${name}-error`}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              // Typing then replaces a remembered name instead of adding to it.
              onFocus={name === 'player' ? (event) => event.currentTarget.select() : undefined}
              onInvalid={(event) => showError(event, name, missing)}
              onChange={(event) => change(name, event.target.value)}
            />
            {errors[name] && (
              <p id={`${name}-error`} className={styles.error}>
                {errors[name]}
              </p>
            )}
          </div>
        ))}
        <fieldset className={styles.visibility}>
          <legend>If the room is new, make it</legend>
          <RadioOption
            group="visibility"
            name="Private"
            description="Friends join with a link"
            isChecked={!isPublic}
            onPick={() => setIsPublic(false)}
          />
          <RadioOption
            group="visibility"
            name="Public"
            description="Listed here for everyone"
            isChecked={isPublic}
            onPick={() => setIsPublic(true)}
          />
        </fieldset>
        <button type="submit">Join</button>
      </form>
      <PublicRooms onJoin={joinListed} />
    </>
  )
}
