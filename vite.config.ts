import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: process.env.GITHUB_ACTIONS ? '/knowledge/' : './',
  server: {
    host: 'localhost', port: 5173, strictPort: true, cors: false,
    proxy: { '/api': { target: 'http://127.0.0.1:4174', changeOrigin: false } },
  },
})
