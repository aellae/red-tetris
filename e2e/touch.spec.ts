import { board, expect, fallingPiece, start, test, tower } from './game.ts'

const PHONE = { width: 375, height: 667 }

test('the game can be played on a phone, without scrolling', async ({ join, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright cannot emulate a phone in Firefox')
  const page = await join('duck', { viewport: PHONE, hasTouch: true, isMobile: true })
  for (const name of [/Classic/, /Towers/]) {
    await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
  }
  for (const mode of ['classic', 'towers'] as const) {
    await start(mode, page)
    const field = mode === 'towers' ? tower(page) : board(page)
    const controls = page.getByRole('group', { name: 'Controls' })
    await expect(field).toBeInViewport({ ratio: 1 })
    await expect(controls).toBeInViewport({ ratio: 1 })
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width).toBeLessThanOrEqual(PHONE.width)

    const { x } = await fallingPiece(page)
    await page.getByRole('button', { name: 'Move right' }).tap()
    await expect.poll(async () => (await fallingPiece(page)).x).toBeGreaterThan(x)
    if (mode === 'classic') {
      const drop = page.getByRole('button', { name: 'Hard drop' })
      const over = page.getByText('Game over')
      for (let i = 0; i < 40 && !(await over.isVisible()); i++) {
        await drop.tap({ timeout: 1000 }).catch(() => {})
      }
      // Over the board, so the player doesn't have to scroll to see how it went.
      await expect(over).toBeInViewport({ ratio: 1 })
      await expect(controls).toHaveCount(0)
    }
  }
})

test('the board and buttons also fit on a phone held sideways', async ({ join, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright cannot emulate a phone in Firefox')
  const viewport = { width: 667, height: 330 }
  const page = await join('duck', { viewport, hasTouch: true, isMobile: true })
  await start('classic', page)
  await expect(board(page)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Hard drop' })).toBeInViewport({ ratio: 1 })
})

test('the buttons stay hidden with a mouse and keyboard', async ({ join }) => {
  const page = await join('duck')
  await start('classic', page)
  await expect(page.getByRole('button', { name: 'Move left' })).toHaveCount(0)
})
