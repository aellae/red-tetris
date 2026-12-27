import type { Input } from '../shared/protocol.ts'

/** How each input is shown: its name, its touch button and its key. */
export const CONTROLS: Readonly<Record<Input, { label: string; symbol: string; key: string }>> = {
  left: { label: 'Move left', symbol: '←', key: '←' },
  right: { label: 'Move right', symbol: '→', key: '→' },
  rotate: { label: 'Rotate', symbol: '↻', key: '↑' },
  softDrop: { label: 'Soft drop', symbol: '↓', key: '↓' },
  hardDrop: { label: 'Hard drop', symbol: '↓↓', key: 'Space' },
}
