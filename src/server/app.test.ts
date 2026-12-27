import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from './app.ts'

let clientDir: string
let server: Server
let baseUrl: string

beforeAll(async () => {
  clientDir = await mkdtemp(path.join(tmpdir(), 'red-tetris-'))
  await writeFile(path.join(clientDir, 'index.html'), '<title>Red Tetris</title>')
  await writeFile(path.join(clientDir, 'bundle.js'), '// bundle')
  await writeFile(path.join(clientDir, 'bundle.js.gz'), gzipSync('// bundle'))
  await mkdir(path.join(clientDir, 'assets'))
  await writeFile(path.join(clientDir, 'assets/style-1a2b.css'), 'p {}')
  await writeFile(path.join(clientDir, 'assets/style-1a2b.css.gz'), gzipSync('p {}'))
  await writeFile(path.join(clientDir, 'assets/plain-3c4d.css'), 'a {}')
  await writeFile(path.join(clientDir, 'assets/duck-5e6f.png'), 'duck')
  server = createServer(createApp(clientDir))
  await new Promise<void>((resolve) => server.listen(0, resolve))
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await rm(clientDir, { recursive: true })
})

describe('createApp', () => {
  it.each(['/', '/pond/duck', '/pond', '/%C3%A9tang'])('serves the client page at %s', async (url) => {
    const response = await fetch(baseUrl + url)
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('Red Tetris')
  })

  it('serves bundle.js as JavaScript', async () => {
    const response = await fetch(`${baseUrl}/bundle.js`)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('javascript')
  })

  it.each([
    ['/bundle.js', 'text/javascript', '// bundle'],
    ['/assets/style-1a2b.css', 'text/css', 'p {}'],
  ])('sends %s compressed', async (url, type, content) => {
    const response = await fetch(baseUrl + url, { headers: { 'accept-encoding': 'gzip' } })
    expect(response.headers.get('content-encoding')).toBe('gzip')
    expect(response.headers.get('content-type')).toContain(type)
    expect(response.headers.get('vary')).toContain('Accept-Encoding')
    expect(await response.text()).toBe(content)
  })

  it.each([
    ['the browser does not accept gzip', '/bundle.js', 'identity', '// bundle'],
    ['there is no compressed copy', '/assets/plain-3c4d.css', 'gzip', 'a {}'],
  ])('sends the original when %s', async (_, url, encoding, content) => {
    const response = await fetch(baseUrl + url, { headers: { 'accept-encoding': encoding } })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-encoding')).toBeNull()
    expect(await response.text()).toBe(content)
  })

  it.each(['/assets/style-1a2b.css', '/assets/plain-3c4d.css', '/assets/duck-5e6f.png'])(
    'lets browsers keep %s for good',
    async (url) => {
      const response = await fetch(baseUrl + url)
      expect(response.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    },
  )

  it.each(['/', '/bundle.js'])('has browsers check %s for a new version', async (url) => {
    const response = await fetch(baseUrl + url)
    expect(response.headers.get('cache-control')).toBe('public, max-age=0')
  })

  it.each(['/robots.txt', '/assets', '/assets/missing.png'])('answers 404 at %s', async (url) => {
    expect((await fetch(baseUrl + url)).status).toBe(404)
  })

  it('answers a malformed URL without revealing a stack trace', async () => {
    const response = await fetch(`${baseUrl}/pond/%E0%A4%A`)
    expect(response.status).toBe(400)
    expect(await response.text()).toBe('Bad Request')
  })

  it('hides the details of unexpected errors', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = createApp(clientDir)
    vi.spyOn(app.response, 'sendFile').mockImplementation(() => {
      throw new Error('secret path')
    })
    const broken = createServer(app)
    await new Promise<void>((resolve) => broken.listen(0, resolve))
    const response = await fetch(`http://localhost:${(broken.address() as AddressInfo).port}/pond/duck`)
    broken.close()
    expect(response.status).toBe(500)
    expect(await response.text()).toBe('Internal Server Error')
    expect(log).toHaveBeenCalledOnce()
    vi.restoreAllMocks()
  })
})
