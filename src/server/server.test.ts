import type { AddressInfo } from 'node:net'
import { io as connect } from 'socket.io-client'
import { expect, it, onTestFinished } from 'vitest'
import { startServer } from './server.ts'

it('accepts socket.io connections on the HTTP port', async () => {
  const { http, io } = await startServer(0, '/unused')
  onTestFinished(() => io.close())

  const { port } = http.address() as AddressInfo
  const socket = connect(`http://localhost:${port}`)
  onTestFinished(() => void socket.close())

  await new Promise<void>((resolve, reject) => {
    socket.on('connect', resolve)
    socket.on('connect_error', reject)
  })
  expect(io.engine.clientsCount).toBe(1)
})

it('rejects when the port is already in use', async () => {
  const { http, io } = await startServer(0, '/unused')
  onTestFinished(() => io.close())

  const { port } = http.address() as AddressInfo
  await expect(startServer(port, '/unused')).rejects.toThrow('EADDRINUSE')
})
