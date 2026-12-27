import express, { type ErrorRequestHandler, type Express } from 'express'
import { isName } from './validation.ts'

/** Express would answer with a stack trace, which shows file paths to visitors. */
const answerError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error)
  const status: unknown = error?.status
  if (typeof status === 'number') return void res.sendStatus(status)
  console.error(error)
  res.sendStatus(500)
}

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

  // Only a room: the page asks for the name. Anything else, like /robots.txt, is a missing file.
  app.get('/:room', (req, res, next) => {
    if (!isName(req.params.room)) return next()
    res.sendFile('index.html', { root: clientDir })
  })

  app.use(answerError)

  return app
}
