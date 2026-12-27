/** Calls a function at a constant rate. Knows nothing about the rules, so any game mode can use it. */
export class GameLoop {
  #timer: NodeJS.Timeout | null = null

  get isRunning(): boolean {
    return this.#timer !== null
  }

  start(intervalMs: number, onTick: () => void): void {
    this.stop()
    this.#timer = setInterval(onTick, intervalMs)
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer)
    this.#timer = null
  }
}
