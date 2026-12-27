import { fileURLToPath } from 'node:url'
import { startServer } from './server.ts'

const clientDir = fileURLToPath(new URL('../../dist/client', import.meta.url))
const port = Number(process.env.PORT ?? 3000)
const dbPath = process.env.DB_PATH ?? './data/scores.db'

const { stop } = await startServer({ port, clientDir, dbPath })
console.log(`Red Tetris server listening on http://localhost:${port}`)

/** A frozen browser never confirms that its connection is closed, so we don't wait for ever. */
const STOP_TIMEOUT_MS = 3000

let isStopping = false
const shutDown = () => {
  // With `npm start`, Ctrl+C arrives twice: from the terminal and from npm.
  if (isStopping) return
  isStopping = true
  setTimeout(() => process.exit(), STOP_TIMEOUT_MS).unref()
  // Node.js exits by itself once nothing is left open.
  void stop()
}
// Ctrl+C sends SIGINT. Docker and `node --watch` send SIGTERM.
process.on('SIGINT', shutDown)
process.on('SIGTERM', shutDown)
