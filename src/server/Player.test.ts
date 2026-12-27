import { describe, expect, it } from 'vitest'
import { createBoard } from '../shared/board.ts'
import type { PieceKind } from '../shared/pieces.ts'
import { PieceSequence } from './PieceSequence.ts'
import { Player } from './Player.ts'

/** Equal random numbers keep each bag in order: I J L O S T Z. */
const inOrder = () => new PieceSequence(() => 0)

const only = (kind: PieceKind) => {
  const sequence = inOrder()
  sequence.at = () => kind
  return sequence
}

const playing = (sequence = inOrder()) => {
  const player = new Player('1', 'duck')
  player.start(sequence)
  return player
}

/** Hard-drops an O with its left side on the given column. */
const dropO = (player: Player, column: number) => {
  const steps = Math.abs(column - 4)
  for (let i = 0; i < steps; i++) player.apply(column < 4 ? 'left' : 'right')
  return player.apply('hardDrop')
}

describe('PieceSequence', () => {
  it('gives the same piece for the same index, whoever asks first', () => {
    const sequence = new PieceSequence(Math.random)
    const later = sequence.at(20)
    const first = Array.from({ length: 21 }, (_, i) => sequence.at(i))
    expect(first[20]).toBe(later)
    expect(new Set(first.slice(0, 7)).size).toBe(7)
  })
})

describe('Player', () => {
  it('has no piece before a game starts, and ignores inputs', () => {
    const player = new Player('1', 'duck')
    expect(player.isPlaying).toBe(false)
    expect(player.nextKind).toBeNull()
    expect(player.apply('hardDrop')).toBe(0)
    expect(player.tick()).toBe(0)
    expect(player.board).toEqual(createBoard())
  })

  it('starts with the first piece and knows the next', () => {
    const player = playing()
    expect(player.piece?.state.kind).toBe('I')
    expect(player.nextKind).toBe('J')
  })

  it('applies each movement key', () => {
    const player = playing(only('T'))
    const { x, y } = player.piece!.state
    player.apply('left')
    expect(player.piece!.state.x).toBe(x - 1)
    player.apply('right')
    expect(player.piece!.state.x).toBe(x)
    player.apply('softDrop')
    expect(player.piece!.state.y).toBe(y + 1)
    player.apply('rotate')
    expect(player.piece!.state.rotation).toBe(1)
  })

  it('locks a landed piece on the next tick, leaving time to adjust it', () => {
    const player = playing(only('O'))
    for (let i = 0; i < 18; i++) player.tick()
    expect(player.piece!.state.y).toBe(18)
    expect(player.board).toEqual(createBoard())

    player.apply('softDrop')
    player.apply('left')
    expect(player.piece!.id).toBe(0)

    player.tick()
    expect(player.piece!.id).toBe(1)
    expect(player.spectrum).toEqual([0, 0, 0, 2, 2, 0, 0, 0, 0, 0])
  })

  it('reports cleared lines', () => {
    const player = playing(only('O'))
    expect([0, 2, 4, 6].map((column) => dropO(player, column))).toEqual([0, 0, 0, 0])
    expect(dropO(player, 8)).toBe(2)
    expect(player.board).toEqual(createBoard())
  })

  it('is out when a new piece does not fit', () => {
    const player = playing(only('O'))
    for (let i = 0; i < 9; i++) dropO(player, 4)
    expect(player.isPlaying).toBe(true)
    dropO(player, 4)
    expect(player.isPlaying).toBe(false)
  })

  it('has its pile and falling piece raised by a penalty', () => {
    const player = playing(only('O'))
    for (let i = 0; i < 18; i++) player.tick()
    player.receivePenalty(3)
    expect(player.spectrum).toEqual(Array(10).fill(3))
    expect(player.piece!.state.y).toBe(15)
  })

  it('scores drops and cleared lines, but not gravity', () => {
    const player = playing(only('O'))
    player.tick()
    expect(player.score).toBe(0)
    player.apply('softDrop')
    expect(player.score).toBe(1)
    // 16 rows are left of the 18 an O can fall.
    dropO(player, 0)
    expect(player.score).toBe(1 + 32)
    for (const column of [2, 4, 6, 8]) dropO(player, column)
    expect(player.score).toBe(1 + 32 + 4 * 36 + 300)
  })

  it('gets nothing for a soft drop that cannot move', () => {
    const player = playing(only('O'))
    for (let i = 0; i < 18; i++) player.tick()
    player.apply('softDrop')
    expect(player.score).toBe(0)
  })

  it('keeps the score after going out, and resets it for a new round', () => {
    const player = playing(only('O'))
    for (let i = 0; i < 10; i++) dropO(player, 4)
    expect(player.isPlaying).toBe(false)
    expect(player.score).toBe(2 * (18 + 16 + 14 + 12 + 10 + 8 + 6 + 4 + 2))
    player.start(only('O'))
    expect(player.score).toBe(0)
  })
})
