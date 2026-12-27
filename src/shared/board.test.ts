import { describe, expect, it } from 'vitest'
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  type Board,
  addPenaltyRows,
  clearAndDrop,
  clearLines,
  collides,
  createBoard,
  drop,
  dropBroken,
  hideBlocks,
  liftClear,
  lockPiece,
  moveDown,
  moveLeft,
  moveRight,
  penaltyFor,
  rotate,
  spectrum,
} from './board.ts'
import { type FallingPiece, spawnPiece } from './pieces.ts'

/** Builds a board from its bottom rows: `#` is a block, `x` a penalty cell. */
const boardFrom = (...bottom: string[]): Board => [
  ...createBoard().slice(bottom.length),
  ...bottom.map((row) =>
    [...row].map((char) => {
      if (char === '#') return { type: 'block', kind: 'T', rotation: 0, pieceId: 0 } as const
      return char === 'x' ? ({ type: 'penalty' } as const) : null
    }),
  ),
]

const show = (board: Board, rows: number) =>
  board
    .slice(-rows)
    .map((row) => row.map((c) => (c === null ? '.' : c.type === 'block' ? '#' : 'x')).join(''))

const spawn = (kind: FallingPiece['kind']) => spawnPiece(kind, BOARD_WIDTH)
const FULL = '##########'

it('starts with an empty 10 by 20 board', () => {
  const board = createBoard()
  expect(board).toHaveLength(20)
  expect(board.every((row) => row.length === 10 && row.every((cell) => cell === null))).toBe(true)
})

describe('movement', () => {
  it('moves one column or row at a time', () => {
    const board = createBoard()
    const piece = spawn('T')
    expect(moveLeft(board, piece).x).toBe(piece.x - 1)
    expect(moveRight(board, piece).x).toBe(piece.x + 1)
    expect(moveDown(board, piece).y).toBe(piece.y + 1)
  })

  it('returns the same piece when a wall, the floor or a block is in the way', () => {
    const board = createBoard()
    const left = { ...spawn('O'), x: 0 }
    const right = { ...spawn('O'), x: 8 }
    const landed = drop(board, spawn('O'))
    expect(moveLeft(board, left)).toBe(left)
    expect(moveRight(board, right)).toBe(right)
    expect(moveDown(board, landed)).toBe(landed)

    const onPile = drop(boardFrom(FULL), spawn('O'))
    expect(onPile.y).toBe(landed.y - 1)
  })

  it('refuses a turn that would collide, without kicking off the wall', () => {
    const board = createBoard()
    const upright = { ...rotate(board, spawn('I')), x: -2 }
    expect(collides(board, upright)).toBe(false)
    expect(rotate(board, upright)).toBe(upright)
  })

  it('lets a piece turn as soon as it spawns', () => {
    expect(rotate(createBoard(), spawn('I')).rotation).toBe(1)
  })
})

describe('lockPiece', () => {
  it('records the piece without changing the original board', () => {
    const board = createBoard()
    const locked = lockPiece(board, drop(board, spawn('T')), 7)
    expect(show(locked, 2)).toEqual(['....#.....', '...###....'])
    expect(locked[19]![3]).toEqual({ type: 'block', kind: 'T', rotation: 0, pieceId: 7 })
    expect(board).toEqual(createBoard())
  })

  it('drops the blocks that are above the top row', () => {
    const board = createBoard()
    const locked = lockPiece(board, rotate(board, spawn('I')), 1)
    expect(locked.flat().filter(Boolean)).toHaveLength(3)
  })
})

/** Like `boardFrom`, but each letter is a piece of its own. */
const piecesFrom = (...bottom: string[]): Board =>
  boardFrom(...bottom.map((row) => row.replace(/[a-z]/g, '#').replaceAll('X', 'x'))).map((row, y) =>
    row.map((cell, x) => {
      const char = bottom[y - BOARD_HEIGHT + bottom.length]?.[x]
      return cell?.type === 'block' && char ? { ...cell, pieceId: char.charCodeAt(0) } : cell
    }),
  )

describe('dropBroken', () => {
  it('lets each block of a broken piece fall, and leaves whole pieces hanging', () => {
    const board = dropBroken(piecesFrom('aaa.bbbb..', '..........', '.X........', '..........'))
    expect(show(board, 4)).toEqual(['....####..', '.#........', '.x........', '#.#.......'])
  })

  it('stacks blocks that fall in the same column, in the same order', () => {
    const board = dropBroken(piecesFrom(...['a', 'b', '.', 'a', '.'].map((block) => block.padEnd(10, '.'))))
    expect(board.slice(-3).map((row) => row[0])).toMatchObject(
      ['a', 'b', 'a'].map((id) => ({ pieceId: id.charCodeAt(0) })),
    )
  })

  it('does not let blocks fall through a whole piece', () => {
    const board = dropBroken(piecesFrom('a.........', '..........', 'bbbb......', '..........'))
    expect(show(board, 4)).toEqual(['..........', '#.........', '####......', '..........'])
  })
})

describe('clearAndDrop', () => {
  it('changes nothing without a complete line, even above a gap', () => {
    const board = piecesFrom('a.........', '..........')
    expect(clearAndDrop(board)).toEqual({ board, cleared: 0 })
  })

  it('counts the lines completed by falling blocks too', () => {
    // The first line cuts `a` and `c`. Their last blocks fall into the gaps of the bottom one.
    const board = piecesFrom('a.........', 'aaabbbbccc', '.ddddeeeec', '.ffffgggg.')
    const { board: after, cleared } = clearAndDrop(board)
    expect(clearLines(board).cleared).toBe(1)
    expect(cleared).toBe(2)
    expect(show(after, 3)).toEqual(['..........', '..........', '.########.'])
  })
})

describe('clearLines', () => {
  it('removes complete rows and moves the rest down', () => {
    const { board, cleared } = clearLines(boardFrom('#.........', FULL, '.#........', FULL))
    expect(cleared).toBe(2)
    expect(board).toHaveLength(BOARD_HEIGHT)
    expect(show(board, 4)).toEqual(['..........', '..........', '#.........', '.#........'])
  })

  it('never clears penalty rows', () => {
    const { board, cleared } = clearLines(boardFrom(FULL, 'xxxxxxxxxx'))
    expect(cleared).toBe(1)
    expect(show(board, 2)).toEqual(['..........', 'xxxxxxxxxx'])
  })
})

describe('penalties', () => {
  it.each([
    [0, 0],
    [1, 0],
    [2, 1],
    [4, 3],
  ])('clearing %i lines sends %i', (cleared, expected) => {
    expect(penaltyFor(cleared)).toBe(expected)
  })

  it('pushes the pile up from the bottom', () => {
    const board = addPenaltyRows(boardFrom('#.........'), 2)
    expect(board).toHaveLength(BOARD_HEIGHT)
    expect(show(board, 3)).toEqual(['#.........', 'xxxxxxxxxx', 'xxxxxxxxxx'])
  })

  it('leaves the board alone when there is nothing to add', () => {
    const board = boardFrom('#.........')
    expect(addPenaltyRows(board, 0)).toEqual(board)
  })

  it('lifts a falling piece just clear of the raised pile', () => {
    const landed = drop(createBoard(), spawn('O'))
    const raised = addPenaltyRows(createBoard(), 2)
    expect(liftClear(raised, landed)).toEqual({ ...landed, y: landed.y - 2 })
    expect(liftClear(raised, spawn('O'))).toEqual(spawn('O'))
  })
})

describe('spectrum', () => {
  it('gives the height of the highest block in each column, holes included', () => {
    expect(spectrum(boardFrom('#.........', '..........', '##........'))).toEqual([
      3, 1, 0, 0, 0, 0, 0, 0, 0, 0,
    ])
  })

  it('counts penalty rows', () => {
    expect(spectrum(addPenaltyRows(createBoard(), 1))).toEqual(Array(10).fill(1))
  })
})

it('hides blocks but not penalty rows', () => {
  expect(show(hideBlocks(boardFrom('##........', 'xxxxxxxxxx')), 2)).toEqual([
    '..........',
    'xxxxxxxxxx',
  ])
})
