import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { createApp } from './app.ts'
import type { GameServer } from './GameBroadcaster.ts'
import { Lobby } from './Lobby.ts'

/** Starts HTTP and socket.io on one port. Closing the returned `io` stops both. */
export async function startServer(port: number, clientDir: string) {
  const http = createServer(createApp(clientDir))
  const io: GameServer = new Server(http)
  const lobby = new Lobby(io)
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject)
    http.listen(port, resolve)
  })
  return { http, io, lobby }
}
