import { type Page } from '@playwright/test'
import { board, expect, fallingPiece, lose, start, test, tower } from './game.ts'

const twoPlayers = async (join: (player: string) => Promise<Page>) => {
  const duck = await join('duck')
  await expect(duck.getByText('duck (host) (you)')).toBeVisible()
  const pig = await join('pig')
  await expect(pig.getByText('Waiting for duck')).toBeVisible()
  return { duck, pig }
}

test('invisible: landed pieces vanish, opponents see the spectrum', async ({ join }) => {
  const { duck, pig } = await twoPlayers(join)
  await start('invisible', duck, pig)
  for (let i = 0; i < 3; i++) await pig.keyboard.press('Space')
  await expect(duck.getByRole('img', { name: /^pig: column heights .*[1-9]/ })).toBeVisible()
  await expect(pig.getByLabel('Score', { exact: true })).not.toHaveText('0')
  await expect(board(pig).locator('img')).toHaveCount(1)
  await expect(pig.locator('[data-square]')).toHaveCount(0)

  await lose(pig)
  await expect(duck.getByText('duck wins!')).toBeVisible()
  expect(await board(pig).locator('img').count()).toBeGreaterThan(3)
})

test('heavy gravity: pieces fall much faster for everyone', async ({ join }) => {
  const { duck, pig } = await twoPlayers(join)
  await start('gravity', duck, pig)
  // Both at once: a piece reaches the floor in about 2 seconds.
  await Promise.all(
    [duck, pig].map(async (page) => {
      const before = (await fallingPiece(page)).y
      await page.waitForTimeout(700)
      // Classic falls 2 rows at most in this time.
      expect((await fallingPiece(page)).y - before).toBeGreaterThanOrEqual(4)
    }),
  )
})

test('towers: pieces must be steered onto the platform', async ({ join }) => {
  const { duck, pig } = await twoPlayers(join)
  await start('towers', duck, pig)
  await expect(tower(duck)).toBeVisible()
  // The first piece enters on the left. Seven half squares put it over the platform.
  for (let i = 0; i < 7; i++) await duck.keyboard.press('ArrowRight')
  await expect.poll(async () => (await fallingPiece(duck)).x).toBe(3.5)
  await duck.keyboard.press('Space')
  await pig.keyboard.press('Space')

  await expect(duck.getByLabel('Height', { exact: true })).not.toHaveText('0.0 / 12')
  await expect(pig.getByRole('img', { name: /^duck: height [1-9]/ })).toBeVisible()
  await expect(pig.getByLabel('Height', { exact: true })).toHaveText('0.0 / 12')

  await pig.close()
  await expect(duck.getByText('duck wins!')).toBeVisible()
})
