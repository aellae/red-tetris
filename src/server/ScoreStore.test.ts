import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { ScoreStore } from './ScoreStore.ts'

it('returns the best scores first, and the older one when equal', () => {
  const store = new ScoreStore(':memory:')
  onTestFinished(() => store.close())
  for (const [name, score] of [['duck', 50], ['pig', 300], ['cat', 50], ['cow', 10]] as const) {
    store.add({ name, score })
  }
  expect(store.top(3)).toEqual([
    { name: 'pig', score: 300 },
    { name: 'duck', score: 50 },
    { name: 'cat', score: 50 },
  ])
})

it('keeps scores after a restart, creating the folder if needed', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'red-tetris-'))
  onTestFinished(() => rm(folder, { recursive: true }))
  const file = path.join(folder, 'new', 'scores.db')

  const before = new ScoreStore(file)
  before.add({ name: 'duck', score: 100 })
  before.close()

  const after = new ScoreStore(file)
  expect(after.top(10)).toEqual([{ name: 'duck', score: 100 }])
  after.close()
})
