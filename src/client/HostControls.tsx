import type { GameMode } from '../shared/protocol.ts'
import buttonStyles from './Button.module.css'
import { ModeSummary } from './ModeSummary.tsx'
import { MODE_TEXTS } from './modes.ts'
import { modePicked } from './roomSlice.ts'
import { useAppDispatch } from './store.ts'

/** Shows the host the mode they picked, and lets them go back to the modes. */
export const HostControls = ({ mode }: { mode: GameMode }) => {
  const dispatch = useAppDispatch()

  return (
    <ModeSummary mode={mode} heading={<h3>{MODE_TEXTS[mode].name}</h3>}>
      <button
        type="button"
        className={buttonStyles.quiet}
        onClick={() => dispatch(modePicked(null))}
      >
        <span aria-hidden="true">← </span>Change mode
      </button>
    </ModeSummary>
  )
}
