import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApp } from './app.ts'

let clientDir: string
let server: Server
let baseUrl: string

beforeAll(async () => {
  clientDir = await mkdtemp(path.join(tmpdir(), 'red-tetris-'))
  await writeFile(path.join(clientDir, 'index.html'), '<title>Red Tetris</title>')
  await writeFile(path.join(clientDir, 'bundle.js'), '// bundle')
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
