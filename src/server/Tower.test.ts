import { describe, expect, it, onTestFinished } from 'vitest'
import { PIECE_KINDS, type PieceKind } from '../shared/pieces.ts'
import { HOLD_MS, PLATFORM } from '../shared/towers.ts'
import { PieceSequence } from './PieceSequence.ts'
import { TOWER_TICK_MS, Tower } from './Tower.ts'

const TARGET = 3
const HOLD_TICKS = HOLD_MS / TOWER_TICK_MS

const towerOf = (...kinds: PieceKind[]) => {
  const sequence = new PieceSequence(() => 0)
  sequence.at = (index) => kinds[index % kinds.length]!
  const tower = new Tower(sequence)
  onTestFinished(() => tower.free())
  const wait = (ticks: number) => {
    for (let i = 0; i < ticks; i++) tower.tick(TARGET)
  }
  const press = (input: Parameters<Tower['apply']>[0], times = 1) => {
    for (let i = 0; i < times; i++) tower.apply(input)
  }
  const guided = () => tower.state.pieces.at(-1)!
  const steerTo = (x: number) => {
    const steps = (x - guided().x) * 2
    press(steps < 0 ? 'left' : 'right', Math.abs(steps))
  }
  const dropAt = (x: number) => {
    steerTo(x)
    press('hardDrop')
  }
  return { tower, wait, press, guided, steerTo, dropAt }
}

describe('the guided piece', () => {
  it('falls at a constant speed and moves by half squares', () => {
    const { wait, press, guided, steerTo } = towerOf('O')
    steerTo(4)
    const start = guided()
    wait(5)
    expect(guided().y - start.y).toBeCloseTo(1)
    wait(5)
    expect(guided().y - start.y).toBeCloseTo(2)
    press('left')
    expect(guided().x).toBe(start.x - 0.5)
    press('right', 2)
    expect(guided().x).toBe(start.x + 0.5)
    press('rotate')
    expect(guided().rotation).toBe(1)
    press('softDrop')
    expect(guided().y - start.y).toBeCloseTo(3)
  })

  it('stays inside the field', () => {
    const { press, guided } = towerOf('O')
    press('left', 50)
    expect(guided().x).toBe(0)
    press('right', 50)
    expect(guided().x).toBe(8)
  })

  it('cannot be steered into the tower', () => {
    const { press, guided, dropAt } = towerOf('O')
    dropAt(4)
    dropAt(4)
    // Down beside the tower, which covers columns 4 and 5.
    press('softDrop', 17)
    press('right', 20)
    expect(guided().x).toBeCloseTo(2, 0)
    expect(guided().x).toBeLessThanOrEqual(2)
  })

  it('is replaced by the next one when it misses the platform', () => {
    const { tower, press, guided } = towerOf('O', 'T')
    press('hardDrop')
    expect(guided()).toMatchObject({ id: 1, kind: 'T' })
    expect(tower.state).toMatchObject({ height: 0, nextKind: 'O' })
    expect(tower.state.pieces).toHaveLength(1)
  })
})

describe('landed pieces', () => {
  it('rest on the platform and on each other', () => {
    const { tower, wait, dropAt } = towerOf('O')
    // Dropped without a tick in between, as fast fingers would.
    dropAt(4)
    dropAt(4)
    wait(20)
    const [first, second] = tower.state.pieces
    expect(first!.y).toBeCloseTo(PLATFORM.y - 2, 1)
    expect(second!.y).toBeCloseTo(PLATFORM.y - 4, 1)
    expect(first!.rotation).toBeCloseTo(0, 1)
    expect(tower.state.height).toBeCloseTo(4, 0)
  })

  it('tip over the edge when they are not supported, and disappear', () => {
    const { tower, wait, dropAt } = towerOf('O')
    // Only a quarter of the piece is on the platform.
    dropAt(1.5)
    wait(6)
    expect(tower.state.pieces[0]!.rotation).not.toBeCloseTo(0, 2)
    wait(60)
    expect(tower.state.pieces.some(({ id }) => id === 0)).toBe(false)
    expect(tower.state.height).toBe(0)
  })

  it('never jump by a full turn while tumbling', () => {
    const { tower, wait, dropAt } = towerOf('I')
    dropAt(0.5)
    let last = 0
    for (let i = 0; i < 80; i++) {
      wait(1)
      const piece = tower.state.pieces.find(({ id }) => id === 0)
      if (!piece) break
      expect(Math.abs(piece.rotation - last)).toBeLessThan(1)
      last = piece.rotation
    }
    expect(last).not.toBe(0)
  })
})

describe('holding the line', () => {
  it('wins only after staying above it for the whole time', () => {
    const { tower, wait, dropAt } = towerOf('O')
    dropAt(4)
    wait(HOLD_TICKS)
    expect(tower.state.holdMs).toBe(0)
    dropAt(4)
    wait(HOLD_TICKS - 1)
    expect(tower.hasHeld).toBe(false)
    wait(1)
    expect(tower.hasHeld).toBe(true)
  })

  it('starts again when the tower falls below the line', () => {
    const { tower, wait, press, dropAt } = towerOf('O', 'I')
    dropAt(4)
    // An upright I on the very edge of the O stands above the line, then falls off.
    press('rotate')
    dropAt(1.5)
    wait(2)
    expect(tower.state.holdMs).toBeGreaterThan(0)
    for (let i = 0; i < 40 && tower.state.holdMs > 0; i++) wait(1)
    expect(tower.state.holdMs).toBe(0)
  })
})

// 6000 ticks of physics take about a second, but several times that on a busy computer.
it('never flings pieces upwards, however carelessly they are dropped', () => {
  let seed = 1
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let game = 0; game < 10; game++) {
    const tower = new Tower(new PieceSequence(random))
    let before = new Map<number, number>()
    for (let tick = 0; tick < 600; tick++) {
      if (random() < 0.3) tower.apply(random() < 0.5 ? 'left' : 'right')
      if (random() < 0.1) tower.apply('rotate')
      if (random() < 0.08) tower.apply('hardDrop')
      tower.tick(Infinity)
      const now = new Map(tower.state.pieces.slice(0, -1).map(({ id, y }) => [id, y]))
      now.forEach((y, id) => expect((before.get(id) ?? y) - y).toBeLessThan(0.6))
      before = now
    }
    tower.free()
  }
}, 30_000)

it('is never built by doing nothing', () => {
  for (const kind of PIECE_KINDS) {
    const { tower, wait } = towerOf(kind)
    for (let i = 0; i < 40; i++) {
      wait(20)
      expect(tower.state.holdMs).toBe(0)
    }
  }
})
