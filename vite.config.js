import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves project sites from /<repo-name>/. CI passes BASE_PATH
// derived from the actual repo name, so renaming the repo needs no code edit.
const BASE = process.env.BASE_PATH || '/5-6-7/';

export default defineConfig(({ mode }) => ({
  base: mode === 'development' ? '/' : BASE,
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'samples/**/*'],
      workbox: {
        // Precache the whole build, samples included — offline is a hard
        // requirement (spec §1, §9).
        globPatterns: ['**/*.{js,css,html,png,svg,json,wav,mp3,ogg}'],
      },
      manifest: {
        name: '5-6-7',
        short_name: '5-6-7',
        description: 'Layered salsa groove practice tool',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0d0f13',
        theme_color: '#0d0f13',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
}));
