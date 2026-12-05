/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? '8000'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    proxy: {
      '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // Each worker sets up jsdom once and reuses it for its files, instead of once per file.
    // Testing Library's cleanup after every test keeps the page empty between them.
    isolate: false,
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
})
