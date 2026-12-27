import type { GameMode } from '../shared/protocol.ts'

export const MODE_TEXTS: Readonly<Record<GameMode, { name: string; description: string }>> = {
  classic: { name: 'Classic', description: 'The original rules' },
  invisible: { name: 'Invisible', description: 'Pieces vanish once they land' },
  gravity: { name: 'Heavy gravity', description: 'Pieces fall five times faster, and cut pieces collapse' },
  towers: { name: 'Towers', description: 'Stack up to the line and hold it for 3 seconds' },
}
