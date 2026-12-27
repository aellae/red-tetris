import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HOLD_MS } from '../shared/towers.ts'
import { Game } from './Game.ts'
import { PieceSequence } from './PieceSequence.ts'
import { TOWER_TICK_MS } from './Tower.ts'
import { IDLE_MS, TowersRound } from './TowersRound.ts'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(PieceSequence.prototype, 'at').mockReturnValue('O')
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const gameWith = (...names: string[]) => {
  const game = new Game()
  const over = vi.fn()
  game.on('over', over)
  const players = names.map((name) => game.join(name, name))
  game.start(names[0]!, 'towers')
  return { game, over, players }
}

/** Pieces enter from the left and the right in turn, four squares from the middle. */
const dropInMiddle = (game: Game, id: string, index: number) => {
  for (let i = 0; i < 8; i++) game.input(id, index % 2 === 0 ? 'right' : 'left')
  game.input(id, 'hardDrop')
}

/** Seven O pieces stand higher than the line. */
const build = (game: Game, id: string) => {
  for (let i = 0; i < 7; i++) {
    dropInMiddle(game, id, i)
    vi.advanceTimersByTime(TOWER_TICK_MS * 4)
  }
}

it('is won by the first tower to hold the line, with its time', () => {
  const { game, over, players } = gameWith('duck', 'pig')
  build(game, 'pig')
  expect(over).not.toHaveBeenCalled()
  vi.advanceTimersByTime(HOLD_MS)
  expect(over).toHaveBeenCalledExactlyOnceWith({
    winner: players[1],
    seconds: expect.closeTo(4.3, 0),
  })
  expect(game.isRunning).toBe(false)
  // Only the wait for the host to start again.
  expect(vi.getTimerCount()).toBe(1)
})

it('is a draw when two towers get there on the same tick', () => {
  const { game, over } = gameWith('duck', 'pig')
  for (let i = 0; i < 7; i++) {
    dropInMiddle(game, 'duck', i)
    dropInMiddle(game, 'pig', i)
    vi.advanceTimersByTime(TOWER_TICK_MS * 4)
  }
  vi.advanceTimersByTime(HOLD_MS)
  expect(over).toHaveBeenCalledExactlyOnceWith({ winner: null, seconds: expect.any(Number) })
})

it('can be played alone, and still shows the tower afterwards', () => {
  const { game, over, players } = gameWith('duck')
  build(game, 'duck')
  vi.advanceTimersByTime(HOLD_MS)
  expect(over).toHaveBeenCalledOnce()
  const round = game.round as TowersRound
  expect(round.towerOf(players[0]!)!.state.height).toBeGreaterThan(12)
})

it('is won by the player left when the others leave', () => {
  const { game, over, players } = gameWith('duck', 'pig')
  game.leave('duck')
  expect(over).toHaveBeenCalledExactlyOnceWith({ winner: players[1], seconds: null })
  // Leaving after the end must not free the same physics world twice.
  game.leave('pig')
  expect(game.players).toEqual([])
})

it('ends without a winner when everyone is idle, so that others can join', () => {
  const { game, over } = gameWith('duck', 'pig')
  vi.advanceTimersByTime(IDLE_MS - 1000)
  expect(over).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1000 + TOWER_TICK_MS)
  expect(over).toHaveBeenCalledExactlyOnceWith({ winner: null, seconds: null })
  expect(game.join('cat', 'cat').name).toBe('cat')
})

it('goes on as long as one player is active', () => {
  const { game, over } = gameWith('duck', 'pig')
  for (let i = 0; i < 3; i++) {
    vi.advanceTimersByTime(IDLE_MS - 1000)
    game.input('pig', 'left')
  }
  expect(over).not.toHaveBeenCalled()
  game.leave('duck')
})

it('can be followed by a classic round', () => {
  const { game, players } = gameWith('duck', 'pig')
  game.leave('pig')
  expect(game.start('duck', 'classic')).toBe(true)
  expect(game.isPlaying(players[0]!)).toBe(true)
  game.input('duck', 'hardDrop')
  expect(players[0]!.score).toBeGreaterThan(0)
})
