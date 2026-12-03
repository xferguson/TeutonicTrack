/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { pigmentsPlugin } from './src/theme/pigmentTokens';

// GitHub Pages serves project sites from /<repo>/. Override with BASE_PATH if needed
// (e.g. BASE_PATH=/ for a custom domain).
const base = process.env.BASE_PATH ?? '/TeutonicTrack/';

export default defineConfig({
  base,
  plugins: [
    pigmentsPlugin(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'TeutonicTrack',
        short_name: 'Teutonic',
        description:
          'Learn the Germanic languages side by side, after Frederick Bodmer’s The Loom of Language.',
        lang: 'en',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#f6f1e7',
        theme_color: '#2f3e46',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,json,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'node',
    setupFiles: ['fake-indexeddb/auto'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.{ts,mjs}'],
  },
});
