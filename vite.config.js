import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: '0.0.0.0',  // Allow all network interfaces
    middlewareMode: false,
    hmr: {
      // For Codespaces: use port 443 to connect through GitHub proxy
      // For local dev: uses localhost
      host: process.env.CODESPACE_NAME ? undefined : 'localhost',
      port: process.env.CODESPACE_NAME ? 443 : 3000,
      protocol: process.env.CODESPACE_NAME ? 'wss' : 'ws'
    }
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
    minify: 'terser'
  }
})
