import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { GameMode, Leaderboards, ScoreEntry } from '../shared/protocol.ts'
import { isRace } from '../shared/score.ts'

/** Saves scores in an SQLite file, so they outlive the server. */
export class ScoreStore {
  readonly #db: DatabaseSync

  /** `file` can be `:memory:` for a store that saves nothing. */
  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true })
    this.#db = new DatabaseSync(file)
    this.#db.exec(`
      CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        score INTEGER NOT NULL,
        played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        mode TEXT NOT NULL DEFAULT 'classic'
      );
    `)
    this.#addMissingMode()
    this.#db.exec(`
      DROP INDEX IF EXISTS scores_by_score;
      CREATE INDEX IF NOT EXISTS scores_by_mode ON scores (mode, score);
    `)
  }

  /** Files from before each mode had its own scores only hold classic ones. */
  #addMissingMode(): void {
    const columns = this.#db.prepare('PRAGMA table_info(scores)').all()
    if (columns.some(({ name }) => name === 'mode')) return
    this.#db.exec("ALTER TABLE scores ADD COLUMN mode TEXT NOT NULL DEFAULT 'classic'")
  }

  add(mode: GameMode, { name, score }: ScoreEntry): void {
    // Placeholders keep names as data: they can never be run as SQL.
    this.#db
      .prepare('INSERT INTO scores (mode, name, score) VALUES (?, ?, ?)')
      .run(mode, name, score)
  }

  /** Best first. When scores are equal, whoever got there first stays ahead. */
  top(mode: GameMode, count: number): readonly ScoreEntry[] {
    const order = isRace(mode) ? 'ASC' : 'DESC'
    return this.#db
      .prepare(`SELECT name, score FROM scores WHERE mode = ? ORDER BY score ${order}, id LIMIT ?`)
      .all(mode, count)
      .map((row) => ({ name: String(row.name), score: Number(row.score) }))
  }

  topOfEachMode(count: number): Leaderboards {
    return {
      classic: this.top('classic', count),
      invisible: this.top('invisible', count),
      gravity: this.top('gravity', count),
      towers: this.top('towers', count),
    }
  }

  close(): void {
    this.#db.close()
  }
}
