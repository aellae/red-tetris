import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { ScoreEntry } from '../shared/protocol.ts'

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
        played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS scores_by_score ON scores (score DESC, id);
    `)
  }

  add({ name, score }: ScoreEntry): void {
    // Placeholders keep names as data: they can never be run as SQL.
    this.#db.prepare('INSERT INTO scores (name, score) VALUES (?, ?)').run(name, score)
  }

  /** Best first. When scores are equal, whoever got there first stays ahead. */
  top(count: number): readonly ScoreEntry[] {
    return this.#db
      .prepare('SELECT name, score FROM scores ORDER BY score DESC, id LIMIT ?')
      .all(count)
      .map((row) => ({ name: String(row.name), score: Number(row.score) }))
  }

  close(): void {
    this.#db.close()
  }
}
