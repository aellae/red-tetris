import {
  board,
  clearSeveralLines,
  expect,
  fallingPiece,
  lose,
  start,
  test,
  watchField,
} from './game.ts'

test('every key does its job, and gravity works by itself', async ({ join }) => {
  const page = await join('duck')
  await start('classic', page)
  const x = async () => (await fallingPiece(page)).x
  const y = async () => (await fallingPiece(page)).y

  const from = await x()
  await page.keyboard.press('ArrowLeft')
  await expect.poll(x).toBe(from - 1)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect.poll(x).toBe(from + 1)
  await page.keyboard.press('ArrowUp')
  await expect.poll(async () => (await fallingPiece(page)).rotation).toBe(1)

  const height = await y()
  await expect.poll(y).toBeGreaterThan(height)
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown')
  await expect.poll(y).toBeGreaterThanOrEqual(height + 6)

  await page.keyboard.press('Space')
  // The landed piece, the guide and the next piece.
  await expect(board(page).locator('img')).toHaveCount(3)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('a held key keeps moving the piece, also while it turns', async ({ join }) => {
  const page = await join('duck')
  await start('classic', page)
  await page.keyboard.down('ArrowLeft')
  await page.keyboard.press('ArrowUp')
  // At the wall, at most one empty column is left beside the piece in its box.
  await expect.poll(async () => (await fallingPiece(page)).x).toBeLessThanOrEqual(0)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('ArrowRight')
  const x = (await fallingPiece(page)).x
  await page.waitForTimeout(400)
  expect((await fallingPiece(page)).x).toBeGreaterThanOrEqual(x)
})

test('a solo game ends when the field is full, and can be played again', async ({ join }) => {
  const page = await join('duck')
  await start('classic', page)
  await lose(page)
  await expect(page.getByText('Game over')).toBeVisible()
  await start('classic', page)
  await expect(page.getByLabel('Score', { exact: true })).toHaveText(/^\d$/)
  await expect(board(page).locator('img:not([data-guide])')).toHaveCount(1)
})

test('a full match: penalties, spectrums, scores and a winner', async ({ join, browserName }) => {
  test.setTimeout(120_000)
  const duck = await join('duck')
  await expect(duck.getByText('duck host you')).toBeVisible()
  const field = watchField(duck)
  // Reloading makes the page connect again, now that the messages are being watched.
  await duck.reload()
  await expect(duck.getByText('duck host you')).toBeVisible()
  const pig = await join('pig')
  await expect(pig.getByText('Waiting for duck')).toBeVisible()
  await start('classic', duck, pig)

  const cleared = await clearSeveralLines(duck, field)
  const penaltyCells = pig.locator('[data-square="penalty"]')
  await expect(penaltyCells, browserName).toHaveCount((cleared - 1) * 10)
  const penalty = Array(10).fill(cleared - 1).join(', ')
  await expect(duck.getByRole('img', { name: `pig: column heights ${penalty}` })).toBeVisible()
  await expect(duck.locator('[data-square="penalty"]')).toHaveCount(0)

  const score = await duck.getByLabel('Score', { exact: true }).innerText()
  await expect(pig.getByText(`${score} points`)).toBeVisible()

  await lose(pig)
  await expect(duck.getByText('duck wins!')).toBeVisible()
  await expect(pig.getByText('duck wins!')).toBeVisible()
  await start('classic', duck, pig)
  await expect(penaltyCells).toHaveCount(0)
})
