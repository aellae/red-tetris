import type { Board } from './board.ts'
import type { FallingPiece, PieceKind } from './pieces.ts'

export const INPUTS = ['left', 'right', 'rotate', 'softDrop', 'hardDrop'] as const
export type Input = (typeof INPUTS)[number]

export const GAME_MODES = ['classic', 'invisible', 'gravity', 'towers'] as const
export type GameMode = (typeof GAME_MODES)[number]

/**
 * What room and player names look like. A string, so that the join form can use it as the
 * `pattern` of its fields. Browsers need the hyphen escaped.
 */
export const NAME_PATTERN = String.raw`[\p{L}\p{N}_\-]{1,16}`

/** With others waiting, a host who doesn't start a round for this long passes the role on. */
export const HOST_IDLE_MS = 60_000

export type JoinRequest = Readonly<{
  room: string
  player: string
  /** Only counts for the player who opens the room. A room is private unless they ask otherwise. */
  isPublic: boolean
}>
export type JoinRefusal =
  | 'invalid-name'
  | 'name-taken'
  | 'already-running'
  | 'already-joined'
  | 'room-full'
  | 'server-full'
export type JoinReply = Readonly<{ ok: true } | { ok: false; reason: JoinRefusal }>

export type RoomState = Readonly<{
  /** The host first, then the others in the order in which they would become host. */
  players: readonly Readonly<{ name: string; isPlaying: boolean }>[]
  host: string | null
  isRunning: boolean
  /** The mode of the current round, or of the last one between rounds. */
  mode: GameMode
  /** Public rooms are listed on the home page. */
  isPublic: boolean
}>
/** What the home page shows of a public room. */
export type RoomSummary = Readonly<{
  name: string
  players: number
  isRunning: boolean
  isFull: boolean
}>
export type GameState = Readonly<{
  board: Board
  piece: FallingPiece | null
  nextKind: PieceKind | null
  score: number
}>
export type OpponentSpectrum = Readonly<{
  name: string
  spectrum: readonly number[]
  score: number
}>
/** `score` is in points, or in seconds for a mode that is a race. */
export type ScoreEntry = Readonly<{ name: string; score: number }>
/** The best scores of each mode, best first. */
export type Leaderboards = Readonly<Record<GameMode, readonly ScoreEntry[]>>
export type GameResult = Readonly<{
  winner: string | null
  /** The winner's time, in modes that are a race. */
  seconds: number | null
}>

/** Places are in squares and can be fractions. `rotation` counts quarter turns. */
export type TowerPiece = Readonly<{
  id: number
  kind: PieceKind
  x: number
  y: number
  rotation: number
}>
export type TowerState = Readonly<{
  /** The last one is the piece the player steers. */
  pieces: readonly TowerPiece[]
  nextKind: PieceKind
  height: number
  /** How long the tower has been above the line. */
  holdMs: number
}>
export type OpponentTower = Readonly<{ name: string; height: number; isHolding: boolean }>

export type ClientToServerEvents = {
  'room:join': (request: JoinRequest, reply: (result: JoinReply) => void) => void
  'game:start': (mode: GameMode) => void
  'game:input': (input: Input) => void
}

export type ServerToClientEvents = {
  'room:state': (state: RoomState) => void
  'game:state': (state: GameState) => void
  'game:spectrums': (spectrums: readonly OpponentSpectrum[]) => void
  /** Null for a player who was not in the last round. */
  'tower:state': (state: TowerState | null) => void
  'tower:opponents': (towers: readonly OpponentTower[]) => void
  'game:over': (result: GameResult) => void
  /** Sent on connecting, and to everyone when a new score is saved. */
  leaderboard: (leaderboards: Leaderboards) => void
  /** The public rooms. Sent on connecting and when they change, until the player joins a room. */
  rooms: (rooms: readonly RoomSummary[]) => void
}
