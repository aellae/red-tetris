import type { GameMode } from '../shared/protocol.ts'

export const MODE_TEXTS: Readonly<Record<GameMode, { name: string; description: string }>> = {
  classic: { name: 'Classic', description: 'Counts for the best scores' },
  invisible: { name: 'Invisible', description: 'Pieces vanish once they land' },
  gravity: { name: 'Heavy gravity', description: 'Pieces fall three times faster' },
}
