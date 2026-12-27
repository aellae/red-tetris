import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, it, onTestFinished } from 'vitest'
import { ScoreStore } from './ScoreStore.ts'

it('returns the best scores first, and the older one when equal', () => {
  const store = new ScoreStore(':memory:')
  onTestFinished(() => store.close())
  for (const [name, score] of [['duck', 50], ['pig', 300], ['cat', 50], ['cow', 10]] as const) {
    store.add('classic', { name, score })
  }
  expect(store.top('classic', 3)).toEqual([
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
  before.add('classic', { name: 'duck', score: 100 })
  before.close()

  const after = new ScoreStore(file)
  expect(after.top('classic', 10)).toEqual([{ name: 'duck', score: 100 }])
  after.close()
})

it('keeps the scores of each mode apart, and puts the fastest tower first', () => {
  const store = new ScoreStore(':memory:')
  onTestFinished(() => store.close())
  store.add('classic', { name: 'duck', score: 50 })
  store.add('gravity', { name: 'pig', score: 300 })
  store.add('towers', { name: 'cow', score: 61.05 })
  store.add('towers', { name: 'cat', score: 42.5 })
  expect(store.topOfEachMode(10)).toEqual({
    classic: [{ name: 'duck', score: 50 }],
    invisible: [],
    gravity: [{ name: 'pig', score: 300 }],
    towers: [
      { name: 'cat', score: 42.5 },
      { name: 'cow', score: 61.05 },
    ],
  })
})

it('keeps the scores of a file from before modes had their own, as classic ones', async () => {
  const folder = await mkdtemp(path.join(tmpdir(), 'red-tetris-'))
  onTestFinished(() => rm(folder, { recursive: true }))
  const file = path.join(folder, 'scores.db')
  const old = new DatabaseSync(file)
  old.exec(`
    CREATE TABLE scores (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      score INTEGER NOT NULL,
      played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX scores_by_score ON scores (score DESC, id);
    INSERT INTO scores (name, score) VALUES ('duck', 100);
  `)
  old.close()

  const store = new ScoreStore(file)
  onTestFinished(() => store.close())
  store.add('invisible', { name: 'pig', score: 200 })
  expect(store.top('classic', 10)).toEqual([{ name: 'duck', score: 100 }])
  expect(store.top('invisible', 10)).toEqual([{ name: 'pig', score: 200 }])
})
