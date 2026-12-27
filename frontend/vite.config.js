import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    host: '127.0.0.1',
    // Keep the browser's Host so it matches Origin in the backend's same-origin check.
    proxy: { '/api': { target: 'http://127.0.0.1:4173', changeOrigin: false } },
  },
})
