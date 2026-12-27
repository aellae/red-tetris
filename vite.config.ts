import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import react from '@vitejs/plugin-react'
import { type Plugin, defineConfig, loadEnv } from 'vite'

/** Writes a compressed copy next to each script and style sheet. The server sends that one. */
const compress = (): Plugin => ({
  name: 'compress',
  apply: 'build',
  async writeBundle({ dir = '' }, bundle) {
    const names = Object.keys(bundle).filter((name) => /\.(js|css)$/.test(name))
    await Promise.all(
      names.map(async (name) => {
        const file = path.join(dir, name)
        await writeFile(`${file}.gz`, gzipSync(await readFile(file), { level: 9 }))
      }),
    )
  },
})

export default defineConfig(({ mode }) => {
  const serverPort = loadEnv(mode, process.cwd(), 'PORT').PORT ?? '3000'

  return {
    root: fileURLToPath(new URL('./src/client', import.meta.url)),
    plugins: [react(), compress()],
    server: {
      proxy: { '/socket.io': { target: `http://localhost:${serverPort}`, ws: true } },
    },
    build: {
      outDir: fileURLToPath(new URL('./dist/client', import.meta.url)),
      emptyOutDir: true,
      rolldownOptions: {
        // The subject requires a single file named exactly bundle.js.
        output: { entryFileNames: 'bundle.js', codeSplitting: false },
      },
    },
  }
})
