import type { Input } from '../shared/protocol.ts'

/** How long to hold before an input repeats, and how often it then does. */
export type Timing = Readonly<{ delayMs: number; repeatMs: number }>

export const KEY_TIMING: Timing = { delayMs: 170, repeatMs: 40 }
/** Slower than keys, because a finger stays down longer for a single tap. */
export const TOUCH_TIMING: Timing = { delayMs: 220, repeatMs: 70 }

/** Holding a key or button repeats these. Holding Space must not drop piece after piece. */
const REPEATABLE: readonly Input[] = ['left', 'right', 'softDrop']

const OPPOSITES: Readonly<Partial<Record<Input, Input>>> = { left: 'right', right: 'left' }

/**
 * Sends an input when it is pressed, and again while it is held. Each input has its own timer,
 * so turning a piece does not interrupt moving it. We don't use the system's key repeat: it
 * differs per computer, and stops as soon as another key is pressed.
 */
export const createHolds = (send: (input: Input) => void, { delayMs, repeatMs }: Timing) => {
  const timers = new Map<Input, number>()

  const release = (input: Input) => {
    window.clearTimeout(timers.get(input))
    timers.delete(input)
  }

  const repeatAfter = (input: Input, waitMs: number) => {
    const repeat = () => {
      send(input)
      repeatAfter(input, repeatMs)
    }
    timers.set(input, window.setTimeout(repeat, waitMs))
  }

  const press = (input: Input) => {
    release(input)
    // With both directions held, the last one pressed wins. Otherwise the piece would shake.
    const opposite = OPPOSITES[input]
    if (opposite) release(opposite)
    send(input)
    if (REPEATABLE.includes(input)) repeatAfter(input, delayMs)
  }

  const releaseAll = () => [...timers.keys()].forEach(release)

  return { press, release, releaseAll }
}
