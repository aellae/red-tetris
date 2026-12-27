import { randomUUID } from 'node:crypto'
import { type Browser, type BrowserContextOptions, type Page, test as base, expect } from '@playwright/test'
import {
  type Board,
  clearLines,
  drop,
  lockPiece,
  moveLeft,
  moveRight,
  rotate,
  spectrum,
} from '../src/shared/board.ts'
import type { FallingPiece } from '../src/shared/pieces.ts'
import type { GameMode, GameState } from '../src/shared/protocol.ts'

export { expect }

type Join = (player: string, options?: BrowserContextOptions) => Promise<Page>

/** `join` opens a separate browser session per player, all in one room of this test's own. */
export const test = base.extend<{ room: string; join: Join }>({
  // eslint-disable-next-line no-empty-pattern
  room: async ({}, provide) => provide(`r-${randomUUID().slice(0, 8)}`),
  join: async ({ browser, baseURL, room }, provide) => {
    const pages: Page[] = []
    const errors: string[] = []
    await provide(async (player, options = {}) => {
      const page = await openPage(browser, { baseURL, ...options })
      page.on('pageerror', (error) => errors.push(error.message))
      pages.push(page)
      await page.goto(`/${room}/${player}`)
      return page
    })
    await Promise.all(pages.map((page) => page.context().close()))
    expect(errors, 'errors in the page').toEqual([])
  },
})

const openPage = async (browser: Browser, options: BrowserContextOptions) =>
  (await browser.newContext(options)).newPage()

export const MODE_NAMES: Readonly<Record<GameMode, RegExp>> = {
  classic: /Classic/,
  invisible: /Invisible/,
  gravity: /Heavy gravity/,
  towers: /Towers/,
}

/** The host starts, and everybody sees that the round is on. */
export const start = async (mode: GameMode, host: Page, ...others: Page[]) => {
  const option = host.getByRole('button', { name: MODE_NAMES[mode] })
  const back = host.getByRole('button', { name: 'Change mode' })
  await expect(option.or(back)).toBeVisible()
  // After a round the last mode is still picked.
  if (await back.isVisible()) await back.click()
  await option.click()
  await host.getByRole('button', { name: /Start|Play again/ }).click()
  for (const page of [host, ...others]) await expect(page.getByText(/^Mode: /)).toBeVisible()
}

export const board = (page: Page) => page.getByRole('img', { name: 'Your board' })
export const tower = (page: Page) => page.getByRole('img', { name: 'Your tower' })

/** Where the falling piece is. It is always drawn last. */
export const fallingPiece = (page: Page) =>
  page
    .getByRole('img', { name: /^Your (board|tower)$/ })
    .locator('img')
    .last()
    .evaluate((image: HTMLElement) => ({
      x: Number(image.style.getPropertyValue('--x')),
      y: Number(image.style.getPropertyValue('--y')),
      rotation: Number(image.style.getPropertyValue('--rotation')),
    }))

/** Drops pieces down the middle until the player is out. */
export const lose = async (page: Page) => {
  const isOut = page.getByText(/You’re out|Game over|wins!/)
  for (let i = 0; i < 40 && !(await isOut.isVisible()); i++) await page.keyboard.press('Space')
  await expect(isOut).toBeVisible()
}

/** Follows the field the server sends to a page. Call it before the page connects. */
export const watchField = (page: Page) => {
  const latest: { state: GameState | null } = { state: null }
  page.on('websocket', (socket) =>
    socket.on('framereceived', ({ payload }) => {
      const text = String(payload)
      if (text.startsWith('42["game:state"')) latest.state = JSON.parse(text.slice(2))[1]
    }),
  )
  return latest
}

type Plan = { turns: number; steps: number; score: number; cleared: number }

/** Tries every landing place, and prefers a flat field without holes and several lines at once. */
const bestMove = (field: Board, piece: FallingPiece): Plan => {
  let best: Plan | null = null
  let turned = piece
  for (let turns = 0; turns < 4; turns++) {
    for (let steps = -6; steps <= 6; steps++) {
      let moved = turned
      for (let i = 0; i < Math.abs(steps); i++) moved = (steps < 0 ? moveLeft : moveRight)(field, moved)
      const after = clearLines(lockPiece(field, drop(field, moved), 0))
      const heights = spectrum(after.board)
      const filled = after.board.flat().filter(Boolean).length
      const holes = heights.reduce((sum, height) => sum + height, 0) - filled
      const bumps = heights.slice(1).reduce((sum, h, i) => sum + Math.abs(h - heights[i]!), 0)
      const lines = after.cleared > 1 ? 20 : -6 * after.cleared
      const score = lines - 8 * holes - bumps - 0.3 * Math.max(...heights)
      if (!best || score > best.score) best = { turns, steps, score, cleared: after.cleared }
    }
    turned = rotate(field, turned)
  }
  return best!
}

/** Plays through the keyboard until several lines are cleared at once. Returns how many. */
export const clearSeveralLines = async (page: Page, field: { state: GameState | null }) => {
  for (let i = 0; i < 80; i++) {
    await expect.poll(() => field.state?.piece ?? null).not.toBeNull()
    const { board: current, piece } = field.state!
    const plan = bestMove(current, piece!)
    for (let n = 0; n < plan.turns; n++) await page.keyboard.press('ArrowUp')
    for (let n = 0; n < Math.abs(plan.steps); n++) {
      await page.keyboard.press(plan.steps < 0 ? 'ArrowLeft' : 'ArrowRight')
    }
    await page.keyboard.press('Space')
    await expect.poll(() => field.state!.board).not.toEqual(current)
    if (plan.cleared > 1) return plan.cleared
  }
  throw new Error('The test player never cleared several lines')
}
