import { GAME_MODES } from '../shared/protocol.ts'
import { ModeBadge } from './ModeBadge.tsx'
import styles from './ModePicker.module.css'
import { MODE_TEXTS } from './modes.ts'
import { modePicked } from './roomSlice.ts'
import { useAppDispatch } from './store.ts'

/** The host's first screen, in the place of the field. Nothing is sent until the round starts. */
export const ModePicker = () => {
  const dispatch = useAppDispatch()

  return (
    <section className={styles.picker} aria-labelledby="modes">
      <h3 id="modes">Choose a mode</h3>
      <div className={styles.modes}>
        {GAME_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            className={styles.mode}
            onClick={() => dispatch(modePicked(mode))}
          >
            <ModeBadge mode={mode} isScene />
            <span className={styles.name}>{MODE_TEXTS[mode].name}</span>
            <span className={styles.description}>{MODE_TEXTS[mode].description}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
