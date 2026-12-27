import flyd from 'flyd'
import { expect, it } from 'vitest'
import { keyPresses, toInputs } from './streams.ts'

const press = (target: EventTarget, code: string, options: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { code, cancelable: true, ...options })
  target.dispatchEvent(event)
  return event
}

const collect = (target: EventTarget) => {
  const keys = keyPresses(target)
  const inputs = flyd.scan((all: string[], input: string) => [...all, input], [], toInputs(keys))
  return { keys, inputs }
}

it('turns a series of key presses into inputs, in order', () => {
  const target = new EventTarget()
  const { inputs } = collect(target)
  for (const code of ['ArrowLeft', 'KeyA', 'ArrowLeft', 'ArrowUp', 'Space']) press(target, code)
  press(target, 'Space', { repeat: true })
  press(target, 'ArrowDown', { repeat: true })
  press(target, 'ArrowRight', { ctrlKey: true })
  expect(inputs()).toEqual(['left', 'left', 'rotate', 'hardDrop', 'softDrop'])
})

it('stops the page from scrolling even for a repeat that is not sent', () => {
  const target = new EventTarget()
  collect(target)
  expect(press(target, 'Space', { repeat: true }).defaultPrevented).toBe(true)
  expect(press(target, 'KeyA').defaultPrevented).toBe(false)
})

it('removes its listener when the stream ends', () => {
  const target = new EventTarget()
  const { keys, inputs } = collect(target)
  press(target, 'ArrowLeft')
  keys.end(true)
  expect(press(target, 'ArrowLeft').defaultPrevented).toBe(false)
  expect(inputs()).toEqual(['left'])
})
