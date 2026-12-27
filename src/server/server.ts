import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { createApp } from './app.ts'
import type { GameServer } from './GameBroadcaster.ts'
import { Lobby } from './Lobby.ts'
import { ScoreStore } from './ScoreStore.ts'

/** How often to check that players are still there, and how long to wait for an answer. */
const PING = { pingInterval: 5000, pingTimeout: 5000 }

type Options = Readonly<{ port: number; clientDir: string; dbPath: string }>

/** Starts HTTP and socket.io on one port. Closing the returned `io` stops both. */
export async function startServer({ port, clientDir, dbPath }: Options) {
  const http = createServer(createApp(clientDir))
  const io: GameServer = new Server(http, PING)
  const scores = new ScoreStore(dbPath)
  const lobby = new Lobby(io, scores)
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject)
    http.listen(port, resolve)
  })
  return { http, io, lobby, scores }
}
