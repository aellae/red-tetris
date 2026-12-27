import { fileURLToPath } from 'node:url'
import { startServer } from './server.ts'

const clientDir = fileURLToPath(new URL('../../dist/client', import.meta.url))
const port = Number(process.env.PORT ?? 3000)
const dbPath = process.env.DB_PATH ?? './data/scores.db'

await startServer({ port, clientDir, dbPath })
console.log(`Red Tetris server listening on http://localhost:${port}`)
