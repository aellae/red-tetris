export type GameErrorCode = 'already-running' | 'name-taken' | 'not-host'

/** A request the rules refuse. The code is meant to be sent to the client. */
export class GameError extends Error {
  readonly code: GameErrorCode

  constructor(code: GameErrorCode) {
    super(code)
    this.name = 'GameError'
    this.code = code
  }
}
