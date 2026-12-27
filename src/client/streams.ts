import flyd from 'flyd'
import filter from 'flyd/module/filter'
import type { Input, ServerToClientEvents } from '../shared/protocol.ts'
import type { GameSocket } from './store.ts'

// A stream is a value that changes over time. Here each key press or server message is a new
// value, and new streams are derived from others with `map` and `filter`.

/** Every event of one kind on the target. Ending the stream removes the listener. */
export const events = <E extends Event>(target: EventTarget, name: string): flyd.Stream<E> => {
  const stream = flyd.stream<E>()
  const listener = (event: Event) => {
    stream(event as E)
  }
  target.addEventListener(name, listener)
  flyd.on(() => target.removeEventListener(name, listener), stream.end)
  return stream
}

type SocketEvents = ServerToClientEvents & {
  connect: (nothing: undefined) => void
  disconnect: (reason: string) => void
}

export type MessageName = keyof SocketEvents
export type Payload<Name extends MessageName> = Parameters<SocketEvents[Name]>[0]
type Listen<Name extends MessageName> = {
  on: (name: Name, listener: (payload: Payload<Name>) => void) => void
}

/** Every message of one kind from the server. */
export const messages = <Name extends MessageName>(socket: GameSocket, name: Name) => {
  const stream = flyd.stream<Payload<Name>>()
  // socket.io's own type for `on` is too complex for a name that is not known yet.
  const source = socket as unknown as Listen<Name>
  source.on(name, (payload) => {
    stream(payload)
  })
  return stream
}

const KEYS: Readonly<Record<string, Input>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'rotate',
  ArrowDown: 'softDrop',
  Space: 'hardDrop',
}

type Key = Readonly<{ input: Input | undefined; event: KeyboardEvent }>
type GameKey = Key & Readonly<{ input: Input }>
type Keys = flyd.Stream<KeyboardEvent>

const isGameKey = (key: Key): key is GameKey => key.input !== undefined

const hasModifier = ({ ctrlKey, metaKey, altKey }: KeyboardEvent) => ctrlKey || metaKey || altKey

const toGameKeys = (keys: Keys): flyd.Stream<GameKey> =>
  filter(isGameKey, flyd.map((event): Key => ({ input: KEYS[event.code], event }), keys))

/** The inputs whose key goes down. The system's own repeats are dropped: see `createHolds`. */
export const toPresses = (keysDown: Keys): flyd.Stream<Input> => {
  const gameKeys = filter(({ event }) => !hasModifier(event), toGameKeys(keysDown))
  // Otherwise arrows and Space would also scroll the page.
  flyd.on(({ event }) => event.preventDefault(), gameKeys)
  const presses = filter(({ event }) => !event.repeat, gameKeys)
  return flyd.map(({ input }) => input, presses)
}

/** The inputs whose key comes up. */
export const toReleases = (keysUp: Keys): flyd.Stream<Input> =>
  flyd.map(({ input }) => input, toGameKeys(keysUp))

/**
 * Moments after which a key can come up without the page hearing of it: when the window loses
 * focus, and on a Mac while Command is held.
 */
export const toInterruptions = (keysDown: Keys, blurs: flyd.Stream<Event>): flyd.Stream<Event> =>
  flyd.merge(filter(hasModifier, keysDown), blurs)
