/**
 * A token bucket: allows a short burst of `perSecond` actions, then that many per second.
 * Each action takes a token, and tokens come back with time.
 */
export class RateLimiter {
  readonly #perSecond: number
  readonly #now: () => number
  #tokens: number
  #last: number

  /** `now` is in milliseconds. By default it is a clock that never goes backwards. */
  constructor(perSecond: number, now: () => number = () => performance.now()) {
    this.#perSecond = perSecond
    this.#now = now
    this.#tokens = perSecond
    this.#last = now()
  }

  /** Counts one action. Returns false if it is one too many. */
  allows(): boolean {
    const now = this.#now()
    const earned = ((now - this.#last) / 1000) * this.#perSecond
    this.#tokens = Math.min(this.#perSecond, this.#tokens + earned)
    this.#last = now
    if (this.#tokens < 1) return false
    this.#tokens--
    return true
  }
}
