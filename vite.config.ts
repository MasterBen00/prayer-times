import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'district-data-LICENSE.txt'],
      workbox: { globPatterns: ['**/*.{js,css,html,png,webmanifest,txt,woff2}'] },
      manifest: {
        id: '/',
        name: 'Prayer Companion for Bangladesh',
        short_name: 'Prayer Companion',
        description: 'Offline prayer times, Ramadan countdowns, and Qibla for Bangladesh.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#07080d',
        background_color: '#07080d',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [{
          name: 'Compact prayer times',
          short_name: 'Prayer times',
          url: '/?view=compact',
          icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
        }],
      },
    }),
  ],
});
