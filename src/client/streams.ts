import flyd from 'flyd'
import filter from 'flyd/module/filter'
import type { Input, ServerToClientEvents } from '../shared/protocol.ts'
import type { GameSocket } from './store.ts'

// A stream is a value that changes over time. Here each key press or server message is a new
// value, and new streams are derived from others with `map` and `filter`.

/** Every key press on the target. Ending the stream removes the listener. */
export const keyPresses = (target: EventTarget): flyd.Stream<KeyboardEvent> => {
  const stream = flyd.stream<KeyboardEvent>()
  const listener = (event: Event) => {
    stream(event as KeyboardEvent)
  }
  target.addEventListener('keydown', listener)
  flyd.on(() => target.removeEventListener('keydown', listener), stream.end)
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

/** Holding a key or button repeats these. Holding Space must not drop piece after piece. */
export const REPEATABLE: readonly Input[] = ['left', 'right', 'softDrop']

type Press = Readonly<{ input: Input | undefined; event: KeyboardEvent }>
type GamePress = Press & Readonly<{ input: Input }>

const isGamePress = (press: Press): press is GamePress => {
  const { ctrlKey, metaKey, altKey } = press.event
  return press.input !== undefined && !ctrlKey && !metaKey && !altKey
}

/** Turns key presses into game inputs, dropping everything that is not one. */
export const toInputs = (keys: flyd.Stream<KeyboardEvent>): flyd.Stream<Input> => {
  const presses = flyd.map((event): Press => ({ input: KEYS[event.code], event }), keys)
  const gamePresses = filter(isGamePress, presses)
  // Otherwise arrows and Space would also scroll the page.
  flyd.on(({ event }) => event.preventDefault(), gamePresses)
  const wanted = filter(({ input, event }) => !event.repeat || REPEATABLE.includes(input), gamePresses)
  return flyd.map(({ input }) => input, wanted)
}
