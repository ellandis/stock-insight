import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Both the dev server and `npm run preview` forward /api to Express.
const apiProxy = { '/api': 'http://localhost:4000' }

export default defineConfig({
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
  plugins: [
    react(),
    VitePWA({
      // A new version installs itself the next time the app is opened.
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'logo.svg', 'apple-touch-icon-180x180.png'],

      // The web app manifest: what the installed app is called and how it looks.
      manifest: {
        name: 'Stock Insight',
        short_name: 'Stock Insight',
        description: 'Stock quotes, charts, news and an options strategy guide.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#14181f',
        background_color: '#f4f6f8',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },

      // The service worker: what gets cached for offline use.
      workbox: {
        // The app's own files (HTML, JS, CSS, icons) are cached at install.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        // Never answer /api requests with the app's HTML page.
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Stock data: try the network first, fall back to the last
            // answer if offline or slow. Only GET requests are cached, so
            // the assistant (POST /api/agent) is never served from cache.
            urlPattern: ({ url }) => url.pathname.startsWith('/api/stocks/'),
            handler: 'NetworkFirst',
            method: 'GET',
            options: {
              cacheName: 'stock-data',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 150, maxAgeSeconds: 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
})
