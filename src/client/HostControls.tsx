import type { GameMode } from '../shared/protocol.ts'
import cardStyles from './Card.module.css'
import { ModeBadge } from './ModeBadge.tsx'
import { MODE_TEXTS } from './modes.ts'
import { modePicked } from './roomSlice.ts'
import { useAppDispatch } from './store.ts'

/** Shows the host the mode they picked, and lets them go back to the modes. */
export const HostControls = ({ mode }: { mode: GameMode }) => {
  const dispatch = useAppDispatch()

  return (
    <>
      <button type="button" onClick={() => dispatch(modePicked(null))}>
        <span aria-hidden="true">← </span>Change mode
      </button>
      <section className={cardStyles.card} aria-labelledby="mode">
        <h3 id="mode">{MODE_TEXTS[mode].name}</h3>
        <ModeBadge mode={mode} />
        <p>{MODE_TEXTS[mode].description}</p>
      </section>
    </>
  )
}
