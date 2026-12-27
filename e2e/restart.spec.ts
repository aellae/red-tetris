import { type ChildProcess, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, lose, start, test } from './game.ts'

const startServer = async (port: number, dbPath: string) => {
  const server = spawn('node', ['src/server/index.ts'], {
    env: { ...process.env, PORT: String(port), DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  // It prints one line once it is listening.
  await once(server.stdout, 'data')
  return server
}

const stopServer = async (server: ChildProcess) => {
  if (server.exitCode !== null) return
  server.kill()
  // It closes everything by itself, instead of being ended by the signal.
  expect(await once(server, 'exit')).toEqual([0, null])
}

test('players come back by themselves after the server restarts, and scores are kept', async ({
  join,
}, { parallelIndex }) => {
  const port = 3200 + parallelIndex
  const folder = await mkdtemp(path.join(tmpdir(), 'red-tetris-e2e-'))
  let server = await startServer(port, path.join(folder, 'scores.db'))
  try {
    const page = await join('starter')
    await page.goto(`http://localhost:${port}/pond/duck`)
    await start('classic', page)
    await lose(page)
    const best = page.getByRole('list', { name: 'Best scores' })
    await expect(best).toContainText('duck')
    const saved = await best.innerText()

    await stopServer(server)
    await expect(page.getByRole('status')).toHaveText('Connecting…')

    server = await startServer(port, path.join(folder, 'scores.db'))
    await expect(page.getByText('Choose a mode')).toBeVisible({ timeout: 20_000 })
    expect(await best.innerText()).toBe(saved)
    await page.goto(`http://localhost:${port}/`)
    await expect(best).toContainText('duck')
  } finally {
    await stopServer(server)
    await rm(folder, { recursive: true })
  }
})
