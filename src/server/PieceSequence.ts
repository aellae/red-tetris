import { type PieceKind, shuffledBag } from '../shared/pieces.ts'

/** The endless list of pieces shared by all players of a game, who each read it at their own pace. */
export class PieceSequence {
  readonly #random: () => number
  readonly #kinds: PieceKind[] = []

  constructor(random: () => number) {
    this.#random = random
  }

  at(index: number): PieceKind {
    while (this.#kinds.length <= index) this.#kinds.push(...shuffledBag(this.#random))
    return this.#kinds[index]!
  }
}
