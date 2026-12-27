import flyd from 'flyd'
import { expect, it } from 'vitest'
import { events, toInterruptions, toPresses, toReleases } from './streams.ts'

const send = (target: EventTarget, name: string, code: string, options: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent(name, { code, cancelable: true, ...options })
  target.dispatchEvent(event)
  return event
}

const collect = <T>(stream: flyd.Stream<T>) => {
  const all: T[] = []
  flyd.on((value) => void all.push(value), stream)
  return all
}

const setUp = () => {
  const target = new EventTarget()
  const keysDown = events<KeyboardEvent>(target, 'keydown')
  return { target, keysDown, presses: collect(toPresses(keysDown)) }
}

it('turns a series of key presses into inputs, in order and without the repeats', () => {
  const { target, presses } = setUp()
  for (const code of ['ArrowLeft', 'KeyA', 'ArrowLeft', 'ArrowUp', 'Space']) {
    send(target, 'keydown', code)
  }
  send(target, 'keydown', 'ArrowDown', { repeat: true })
  send(target, 'keydown', 'ArrowRight', { ctrlKey: true })
  expect(presses).toEqual(['left', 'left', 'rotate', 'hardDrop'])
})

it('stops the page from scrolling even for a repeat that is not sent', () => {
  const { target } = setUp()
  expect(send(target, 'keydown', 'Space', { repeat: true }).defaultPrevented).toBe(true)
  expect(send(target, 'keydown', 'KeyA').defaultPrevented).toBe(false)
})

it('reports released game keys, even with a modifier held', () => {
  const target = new EventTarget()
  const releases = collect(toReleases(events<KeyboardEvent>(target, 'keyup')))
  send(target, 'keyup', 'KeyA')
  send(target, 'keyup', 'ArrowLeft', { ctrlKey: true })
  expect(releases).toEqual(['left'])
})

it('reports shortcuts and a lost focus as interruptions', () => {
  const { target, keysDown } = setUp()
  const interruptions = collect(toInterruptions(keysDown, events(target, 'blur')))
  send(target, 'keydown', 'ArrowLeft')
  send(target, 'keydown', 'MetaLeft', { metaKey: true })
  target.dispatchEvent(new Event('blur'))
  expect(interruptions.map(({ type }) => type)).toEqual(['keydown', 'blur'])
})

it('removes its listener when the stream ends', () => {
  const { target, keysDown, presses } = setUp()
  send(target, 'keydown', 'ArrowLeft')
  keysDown.end(true)
  expect(send(target, 'keydown', 'ArrowLeft').defaultPrevented).toBe(false)
  expect(presses).toEqual(['left'])
})
