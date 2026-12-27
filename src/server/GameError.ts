import type { JoinRefusal } from '../shared/protocol.ts'

/** A request the rules refuse. The code can be sent to the client. */
export class GameError extends Error {
  readonly code: JoinRefusal

  constructor(code: JoinRefusal) {
    super(code)
    this.name = 'GameError'
    this.code = code
  }
}
