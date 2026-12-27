import { fileURLToPath } from 'node:url'
import { startServer } from './server.ts'

const clientDir = fileURLToPath(new URL('../../dist/client', import.meta.url))
const port = Number(process.env.PORT ?? 3000)

await startServer(port, clientDir)
console.log(`Red Tetris server listening on http://localhost:${port}`)
