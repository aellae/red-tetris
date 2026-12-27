import type { Board } from './board.ts'
import type { FallingPiece, PieceKind } from './pieces.ts'

export const INPUTS = ['left', 'right', 'rotate', 'softDrop', 'hardDrop'] as const
export type Input = (typeof INPUTS)[number]

export const GAME_MODES = ['classic', 'invisible', 'gravity'] as const
export type GameMode = (typeof GAME_MODES)[number]

export type JoinRequest = Readonly<{ room: string; player: string }>
export type JoinRefusal = 'invalid-name' | 'name-taken' | 'already-running' | 'already-joined'
export type JoinReply = Readonly<{ ok: true } | { ok: false; reason: JoinRefusal }>

export type RoomState = Readonly<{
  /** In joining order. */
  players: readonly Readonly<{ name: string; isPlaying: boolean }>[]
  host: string | null
  isRunning: boolean
  /** The mode of the current round, or of the last one between rounds. */
  mode: GameMode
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
export type ScoreEntry = Readonly<{ name: string; score: number }>
export type GameResult = Readonly<{ winner: string | null }>

export type ClientToServerEvents = {
  'room:join': (request: JoinRequest, reply: (result: JoinReply) => void) => void
  'game:start': (mode: GameMode) => void
  'game:input': (input: Input) => void
}

export type ServerToClientEvents = {
  'room:state': (state: RoomState) => void
  'game:state': (state: GameState) => void
  'game:spectrums': (spectrums: readonly OpponentSpectrum[]) => void
  'game:over': (result: GameResult) => void
  /** Sent on connecting, and to everyone when a new score is saved. */
  leaderboard: (entries: readonly ScoreEntry[]) => void
}
