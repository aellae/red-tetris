import express, { type Express } from 'express'

/** Serves the built client. The game itself is played over socket.io. */
export function createApp(clientDir: string): Express {
  const app = express()
  app.disable('x-powered-by')

  app.use(express.static(clientDir))
  // A missing asset must be a 404, not a room called "assets".
  app.use('/assets', (_req, res) => {
    res.sendStatus(404)
  })

  // The client router reads the room and player name from the URL.
  app.get(['/', '/:room/:player'], (_req, res) => {
    res.sendFile('index.html', { root: clientDir })
  })

  return app
}
