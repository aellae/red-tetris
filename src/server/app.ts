import path from 'node:path'
import express, { type ErrorRequestHandler, type Express, type RequestHandler } from 'express'
import { isName } from './validation.ts'

/** Express would answer with a stack trace, which shows file paths to visitors. */
const answerError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error)
  const status: unknown = error?.status
  if (typeof status === 'number') return void res.sendStatus(status)
  console.error(error)
  res.sendStatus(500)
}

/** The build puts a hash of the content in these names, so a file never changes under its name. */
const FOREVER = { maxAge: '1y', immutable: true } as const

/**
 * Sends the compressed copy that the build made of a script or style sheet. Without a copy, or if
 * the browser can't read it, the next handler sends the original. We use gzip and not Brotli,
 * because browsers only accept Brotli over HTTPS or from localhost.
 */
const sendCompressed =
  (clientDir: string): RequestHandler =>
  (req, res, next) => {
    // Tells caches on the way that the answer depends on what the browser accepts.
    res.vary('Accept-Encoding')
    if (!req.acceptsEncodings('gzip')) return next()
    const options = {
      root: clientDir,
      headers: {
        'Content-Encoding': 'gzip',
        'Content-Type': `text/${req.path.endsWith('.js') ? 'javascript' : 'css'}; charset=utf-8`,
      },
      ...(req.path.startsWith('/assets/') && FOREVER),
    }
    res.sendFile(`${req.path}.gz`, options, (error) => {
      if (error && !res.headersSent) next()
    })
  }

/** Serves the built client. The game itself is played over socket.io. */
export function createApp(clientDir: string): Express {
  const app = express()
  app.disable('x-powered-by')

  app.get(/\.(js|css)$/, sendCompressed(clientDir))
  app.use('/assets', express.static(path.join(clientDir, 'assets'), FOREVER))
  // `bundle.js` always has the same name, so the browser asks each time if its copy is still good.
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
