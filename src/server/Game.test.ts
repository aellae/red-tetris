import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HOST_IDLE_MS, type Input } from '../shared/protocol.ts'
import { ClassicRound } from './ClassicRound.ts'
import { Game, TICK_MS } from './Game.ts'
import { PieceSequence } from './PieceSequence.ts'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const gameWith = (...names: string[]) => {
  const game = new Game()
  const over = vi.fn()
  game.on('over', over)
  names.forEach((name) => game.join(name, name))
  const player = (name: string) => game.players.find((p) => p.name === name)!
  return { game, over, player }
}

const onlyO = () => vi.spyOn(PieceSequence.prototype, 'at').mockReturnValue('O')

const hardDrops = (game: Game, id: string, count: number) => {
  for (let i = 0; i < count; i++) game.input(id, 'hardDrop')
}

/** Fills two rows with five O pieces. */
const clearTwoLines = (game: Game, id: string) => {
  for (const [key, steps] of [['left', 4], ['left', 2], ['left', 0], ['right', 2], ['right', 4]] as const) {
    for (let i = 0; i < steps; i++) game.input(id, key)
    game.input(id, 'hardDrop')
  }
}

describe('players', () => {
  it('makes the first player host, then the next one when they leave', () => {
    const { game } = gameWith('duck', 'pig', 'cat')
    expect(game.host?.name).toBe('duck')
    game.leave('duck')
    expect(game.host?.name).toBe('pig')
    game.leave('pig')
    game.leave('cat')
    expect(game.host).toBeNull()
  })

  it('refuses a name that is already taken', () => {
    const { game } = gameWith('duck')
    expect(() => game.join('other', 'duck')).toThrow('name-taken')
  })

  it('refuses new players until the round is over', () => {
    const { game } = gameWith('duck', 'pig')
    game.start('duck')
    expect(() => game.join('cat', 'cat')).toThrow('already-running')
    game.leave('pig')
    expect(game.join('cat', 'cat').name).toBe('cat')
  })

  it('ignores unknown players', () => {
    const { game } = gameWith('duck')
    const change = vi.fn()
    game.on('change', change)
    game.leave('nobody')
    game.input('nobody', 'left')
    expect(change).not.toHaveBeenCalled()
  })
})

describe('an idle host', () => {
  const names = (game: Game) => game.players.map(({ name }) => name)

  it('passes the role on, to one player after another', () => {
    const { game } = gameWith('duck', 'pig', 'cat')
    const change = vi.fn()
    game.on('change', change)
    vi.advanceTimersByTime(HOST_IDLE_MS - 1)
    expect(game.host?.name).toBe('duck')
    vi.advanceTimersByTime(1)
    expect(names(game)).toEqual(['pig', 'cat', 'duck'])
    expect(change).toHaveBeenCalledOnce()
    expect(game.start('duck')).toBe(false)
    vi.advanceTimersByTime(HOST_IDLE_MS)
    expect(game.host?.name).toBe('cat')
  })

  it('stays host while alone', () => {
    const { game } = gameWith('duck', 'pig')
    game.leave('pig')
    vi.advanceTimersByTime(HOST_IDLE_MS * 2)
    expect(vi.getTimerCount()).toBe(0)
    game.join('cat', 'cat')
    vi.advanceTimersByTime(HOST_IDLE_MS - 1)
    expect(game.host?.name).toBe('duck')
  })

  it('gets no extra time when others come and go', () => {
    const { game } = gameWith('duck', 'pig')
    vi.advanceTimersByTime(HOST_IDLE_MS / 2)
    game.join('cat', 'cat')
    game.leave('cat')
    vi.advanceTimersByTime(HOST_IDLE_MS / 2)
    expect(game.host?.name).toBe('pig')
  })

  it('gives a new host the full time', () => {
    const { game } = gameWith('duck', 'pig', 'cat')
    vi.advanceTimersByTime(HOST_IDLE_MS / 2)
    game.leave('duck')
    vi.advanceTimersByTime(HOST_IDLE_MS - 1)
    expect(game.host?.name).toBe('pig')
  })

  it('is only timed between rounds', () => {
    const { game } = gameWith('duck', 'pig', 'cat')
    game.start('duck', 'towers')
    // Someone keeps playing, or the round itself would end for being idle.
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(HOST_IDLE_MS / 2)
      game.input('pig', 'left')
    }
    expect(game.isRunning).toBe(true)
    expect(game.host?.name).toBe('duck')
    vi.advanceTimersByTime(HOST_IDLE_MS)
    expect(game.isRunning).toBe(false)
    expect(game.host?.name).toBe('duck')
    vi.advanceTimersByTime(HOST_IDLE_MS)
    expect(game.host?.name).toBe('pig')
  })
})

describe('start', () => {
  it('is only for the host, and only between rounds', () => {
    const { game } = gameWith('duck', 'pig')
    expect(game.start('pig')).toBe(false)
    expect(game.isRunning).toBe(false)
    expect(game.start('duck')).toBe(true)
    expect(game.start('duck')).toBe(false)
  })

  it('deals everyone the same pieces at the same positions, at their own pace', () => {
    const { game, player } = gameWith('duck', 'pig')
    game.start('duck')
    const dealt = (name: string) =>
      Array.from({ length: 5 }, () => {
        const state = player(name).piece!.state
        game.input(name, 'hardDrop')
        return state
      })
    expect(dealt('duck')).toEqual(dealt('pig'))
  })

  it('clears the fields when a new round starts', () => {
    const { game, player } = gameWith('duck', 'pig')
    game.start('duck')
    hardDrops(game, 'duck', 1)
    game.leave('pig')
    game.start('duck')
    expect(player('duck').spectrum).toEqual(Array(10).fill(0))
  })
})

describe('a round', () => {
  it('makes pieces fall at a constant speed', () => {
    onlyO()
    const { game, player } = gameWith('duck')
    game.start('duck')
    vi.advanceTimersByTime(TICK_MS.classic * 3)
    expect(player('duck').piece!.state.y).toBe(3)
  })

  it('makes pieces fall faster with heavy gravity, for that round only', () => {
    onlyO()
    const { game, player } = gameWith('duck')
    game.start('duck', 'gravity')
    vi.advanceTimersByTime(TICK_MS.classic)
    expect(player('duck').piece!.state.y).toBe(5)

    hardDrops(game, 'duck', 10)
    game.start('duck', 'classic')
    vi.advanceTimersByTime(TICK_MS.classic)
    expect(player('duck').piece!.state.y).toBe(1)
  })

  it.each([
    ['classic', [1, 1, 1, 1, 1, 1, 1, 1, 2, 1], 0],
    ['gravity', Array(10).fill(0), 1],
  ] as const)('in %s mode, handles a cut piece above a hole', (mode, own, penalty) => {
    vi.spyOn(PieceSequence.prototype, 'at').mockImplementation((index) => (index < 4 ? 'I' : 'S'))
    const { game, player } = gameWith('duck', 'pig')
    game.start('duck', mode)
    const place = (...inputs: Input[]) => inputs.forEach((input) => game.input('duck', input))
    // Two rows of eight, then an upright S that completes the upper one, with a hole under it.
    for (let row = 0; row < 2; row++) {
      place('left', 'left', 'left', 'hardDrop')
      place('right', 'hardDrop')
    }
    place('rotate', 'right', 'right', 'right', 'right', 'hardDrop')
    expect(player('duck').spectrum).toEqual(own)
    expect(player('pig').spectrum).toEqual(Array(10).fill(penalty))
  })

  it('sends n - 1 penalty rows to every opponent still playing', () => {
    onlyO()
    const { game, player } = gameWith('duck', 'pig', 'cat', 'dog')
    game.start('duck')
    hardDrops(game, 'dog', 10)
    clearTwoLines(game, 'duck')
    expect(player('duck').spectrum).toEqual(Array(10).fill(0))
    expect(player('pig').spectrum).toEqual(Array(10).fill(1))
    expect(player('cat').spectrum).toEqual(Array(10).fill(1))
    expect(player('dog').spectrum[0]).toBe(0)
  })

  it('is won by the last player standing', () => {
    onlyO()
    const { game, over, player } = gameWith('duck', 'pig', 'cat')
    game.start('duck')
    hardDrops(game, 'duck', 10)
    expect(over).not.toHaveBeenCalled()
    hardDrops(game, 'cat', 10)
    expect(over).toHaveBeenCalledExactlyOnceWith({ winner: player('pig'), seconds: null })
    expect(game.isRunning).toBe(false)
  })

  it('is won by the player left when the others leave', () => {
    const { game, over, player } = gameWith('duck', 'pig')
    game.start('duck')
    game.leave('duck')
    expect(over).toHaveBeenCalledExactlyOnceWith({ winner: player('pig'), seconds: null })
  })

  it('is a draw when the last players go out on the same tick', () => {
    onlyO()
    const { game, over } = gameWith('duck', 'pig')
    game.start('duck')
    hardDrops(game, 'duck', 9)
    hardDrops(game, 'pig', 9)
    vi.advanceTimersByTime(TICK_MS.classic)
    expect(over).toHaveBeenCalledExactlyOnceWith({ winner: null, seconds: null })
  })

  it('goes on alone in solo until the player is out', () => {
    onlyO()
    const { game, over } = gameWith('duck')
    game.start('duck')
    hardDrops(game, 'duck', 9)
    expect(game.isRunning).toBe(true)
    hardDrops(game, 'duck', 1)
    expect(over).toHaveBeenCalledExactlyOnceWith({ winner: null, seconds: null })
  })

  it('stops its timer once everyone has left', () => {
    const { game } = gameWith('duck')
    game.start('duck')
    game.leave('duck')
    expect(game.isRunning).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('an error in the rules', () => {
  const fail = () => {
    throw new Error('broken')
  }

  it.each([
    ['a tick', 'tick', () => vi.advanceTimersByTime(TICK_MS.classic)],
    ['an input', 'input', (game: Game) => game.input('duck', 'left')],
    ['a player leaving', 'leave', (game: Game) => game.leave('pig')],
  ] as const)('during %s ends the round without a winner', (_case, method, act) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { game, over } = gameWith('duck', 'pig')
    game.start('duck')
    const broken = vi.spyOn(ClassicRound.prototype, method).mockImplementation(fail)
    // Cleaning up after an error can fail as well.
    const end = vi.spyOn(ClassicRound.prototype, 'end').mockImplementation(fail)
    act(game)
    expect(over).toHaveBeenCalledExactlyOnceWith({ winner: null, seconds: null })
    expect(game.isRunning).toBe(false)
    // With two players left, the wait for the host to start again.
    expect(vi.getTimerCount()).toBe(game.players.length - 1)
    expect(log).toHaveBeenCalledTimes(2)

    broken.mockRestore()
    end.mockRestore()
    expect(game.start('duck')).toBe(true)
  })

  it('while starting leaves the room as it was', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { game } = gameWith('duck')
    vi.spyOn(PieceSequence.prototype, 'at').mockImplementation(fail)
    expect(game.start('duck')).toBe(false)
    expect(game.isRunning).toBe(false)
    expect(log).toHaveBeenCalledOnce()
  })
})
