import {
  GAME_MODES,
  type GameMode,
  INPUTS,
  type Input,
  type JoinRequest,
  NAME_PATTERN,
} from '../shared/protocol.ts'

// Types vanish at runtime, and anyone can send anything over a socket. So whatever a client
// sends is `unknown` until it has been through one of these functions.

const NAME = new RegExp(`^${NAME_PATTERN}$`, 'u')

/**
 * Static files live under /assets, so a room with that name could never be opened.
 * In lowercase, because Express ignores case in paths: /Assets is the same place.
 */
const RESERVED_ROOMS = ['assets']

export const isName = (value: unknown): value is string => typeof value === 'string' && NAME.test(value)

export function parseJoinRequest(value: unknown): JoinRequest | null {
  if (typeof value !== 'object' || value === null) return null
  const { room, player, isPublic } = value as Record<string, unknown>
  if (!isName(room) || !isName(player) || RESERVED_ROOMS.includes(room.toLowerCase())) return null
  // Anything unclear means private, so that no room is listed by mistake.
  return { room, player, isPublic: isPublic === true }
}

export const isInput = (value: unknown): value is Input =>
  (INPUTS as readonly unknown[]).includes(value)

export const isGameMode = (value: unknown): value is GameMode =>
  (GAME_MODES as readonly unknown[]).includes(value)
