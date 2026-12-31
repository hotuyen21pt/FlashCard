import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const NEEDED = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_KEY']

const config = {
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate' as const,
      // A plain script file: the Content-Security-Policy blocks inline scripts. It also
      // never reloads an open page, so an update cannot wipe a half-written card.
      injectRegister: 'script-defer',
      workbox: {
        importScripts: ['/push.js'],
        // autoUpdate sets these two only with its own register script.
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
      },
      manifest: {
        id: '/',
        name: 'Flashcard',
        short_name: 'Flashcard',
        description: 'Học bằng thẻ ghi nhớ, có giọng đọc và lịch ôn.',
        lang: 'vi',
        theme_color: '#e8ebe9',
        background_color: '#e8ebe9',
        display: 'standalone' as const,
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:8010' },
  },
}

export default defineConfig(({ command, mode }) => {
  // Without them nobody could sign in. A failed build leaves the version that is online.
  const env = loadEnv(mode, process.cwd())
  const missing = NEEDED.filter((name) => !env[name])
  if (command === 'build' && missing.length > 0) {
    throw new Error(`Thiếu biến môi trường: ${missing.join(', ')}. Xem .env.example.`)
  }
  return config
})
