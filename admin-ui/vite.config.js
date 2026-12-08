import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // Bind to all network interfaces for Windows compatibility
    host: '0.0.0.0',
    port: 5173,
    // Allow fallback to another port if 5173 is busy
    strictPort: false,
    // Force IPv4 to avoid Windows IPv6 binding issues
    force: true,
    // Enable detailed logging
    logLevel: 'info',
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
        // Log proxy requests for debugging
        configure: (proxy, _options) => {
          proxy.on('error', (err, _req, _res) => {
            console.log('[Proxy] Error:', err.message)
          })
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            console.log('[Proxy] Request:', req.method, req.url)
          })
        }
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
        configure: (proxy, _options) => {
          proxy.on('error', (err, _req, _res) => {
            console.log('[Proxy] Error:', err.message)
          })
        }
      }
    }
  },
  // Optimize for Windows
  optimizeDeps: {
    force: true
  },
  // Clear cache on startup to avoid stale issues
  clearScreen: false
})
