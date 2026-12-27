import { createServer, type Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import { createApp } from './app.ts'

/** Starts HTTP and socket.io on one port. Closing the returned `io` stops both. */
export async function startServer(port: number, clientDir: string) {
  const http: HttpServer = createServer(createApp(clientDir))
  const io = new Server(http)
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject)
    http.listen(port, resolve)
  })
  return { http, io }
}
