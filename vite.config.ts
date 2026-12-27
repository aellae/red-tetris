import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const serverPort = loadEnv(mode, process.cwd(), 'PORT').PORT ?? '3000'

  return {
    root: fileURLToPath(new URL('./src/client', import.meta.url)),
    plugins: [react()],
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
