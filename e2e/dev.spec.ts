import { board, expect, fallingPiece, lose, start, test, tower } from './game.ts'

test('the game works with npm run dev', async ({ join }) => {
  const duck = await join('duck')
  await start('classic', duck)
  const { x } = await fallingPiece(duck)
  await duck.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await fallingPiece(duck)).x).toBe(x - 1)
  await expect(board(duck).locator('img').first()).toHaveJSProperty('complete', true)
  await lose(duck)
  await start('towers', duck)
  await expect(tower(duck).locator('img')).not.toHaveCount(0)
})
