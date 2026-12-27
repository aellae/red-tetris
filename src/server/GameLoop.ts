/** Calls a function at a constant rate. Knows nothing about the rules, so any game mode can use it. */
export class GameLoop {
  readonly #intervalMs: number
  #timer: NodeJS.Timeout | null = null

  constructor(intervalMs: number) {
    this.#intervalMs = intervalMs
  }

  get isRunning(): boolean {
    return this.#timer !== null
  }

  start(onTick: () => void): void {
    this.stop()
    this.#timer = setInterval(onTick, this.#intervalMs)
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer)
    this.#timer = null
  }
}
