import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {execFileSync} from 'child_process';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'logo.png',
          'icons/icon-192.png',
          'icons/icon-64.png',
          'icons/maskable-192.png',
          'icons/maskable-512.png',
          'icons/apple-touch-icon.png',
        ],
        manifest: {
          id: '/',
          name: 'Talky v3',
          short_name: 'Talky v3',
          description: 'Talky v3 — Dark macOS glass messaging experience.',
          theme_color: '#050816',
          background_color: '#050816',
          display: 'standalone',
          orientation: 'portrait-primary',
          prefer_related_applications: false,
          categories: ['social', 'communication'],
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icons/icon-192.png?v=6',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/logo.png?v=6',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icons/maskable-192.png?v=6',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icons/maskable-512.png?v=6',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Only precache the lightweight app shell & logo so WebAPK/PWA install completes rapidly;
          // lazy chunks & fonts are cached automatically on first use via runtimeCaching.
          ignoreURLParametersMatching: [/^v$/],
          globPatterns: [
            'logo.png',
            'icons/*.png',
            'assets/workbox-*.js',
          ],
          globIgnores: ['**/assets/aistudio/**'],
          navigateFallback: null,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^\/api\/(?:proxy-image|minecraft\/icon).*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'proxied-media-cache',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 14,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /^\/api\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^\/games\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'minigames-assets-cache',
                expiration: {
                  maxEntries: 140,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: ({request}) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'html-navigation-cache',
                networkTimeoutSeconds: 4,
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /\/assets\/.*\.(js|css)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'app-chunks-cache',
                expiration: {
                  maxEntries: 64,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/res\.cloudinary\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'cloudinary-media-cache',
                expiration: {
                  maxEntries: 320,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/cdn\.discordapp\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'discord-collectibles-cache',
                expiration: {
                  maxEntries: 240,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern:
                /^https:\/\/(?:cdn\.jsdelivr\.net\/gh\/jdecked\/twemoji|cdnjs\.cloudflare\.com\/ajax\/libs\/twemoji)\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'discord-twemoji-cache',
                expiration: {
                  maxEntries: 600,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'sync-root-logo-to-public',
        buildStart(): void {
          const rootLogo = path.resolve(__dirname, 'logo.png');
          const publicLogo = path.resolve(__dirname, 'public', 'logo.png');
          const iconsDir = path.resolve(__dirname, 'public', 'icons');
          if (!fs.existsSync(rootLogo)) return;
          const rootStat = fs.statSync(rootLogo);
          const publicStat = fs.existsSync(publicLogo) ? fs.statSync(publicLogo) : null;
          const hasAllIcons = fs.existsSync(path.join(iconsDir, 'maskable-512.png'));
          if (!publicStat || !hasAllIcons || rootStat.mtimeMs > publicStat.mtimeMs + 1000) {
            fs.mkdirSync(iconsDir, {recursive: true});
            try {
              execFileSync('convert', [
                rootLogo,
                '-fuzz',
                '1%',
                '-trim',
                '+repage',
                '-resize',
                '506x506',
                '-background',
                'none',
                '-gravity',
                'center',
                '-extent',
                '512x512',
                publicLogo,
              ]);
              execFileSync('convert', [
                rootLogo,
                '-fuzz',
                '1%',
                '-trim',
                '+repage',
                '-resize',
                '188x188',
                '-background',
                'none',
                '-gravity',
                'center',
                '-extent',
                '192x192',
                path.join(iconsDir, 'icon-192.png'),
              ]);
              execFileSync('convert', [
                rootLogo,
                '-fuzz',
                '1%',
                '-trim',
                '+repage',
                '-resize',
                '62x62',
                '-background',
                'none',
                '-gravity',
                'center',
                '-extent',
                '64x64',
                path.join(iconsDir, 'icon-64.png'),
              ]);
              execFileSync('convert', [
                rootLogo,
                '-fuzz',
                '1%',
                '-trim',
                '+repage',
                '-resize',
                '392x392',
                '-background',
                '#0b0e16',
                '-gravity',
                'center',
                '-extent',
                '512x512',
                '-alpha',
                'remove',
                '-alpha',
                'off',
                path.join(iconsDir, 'maskable-512.png'),
              ]);
              execFileSync('convert', [
                rootLogo,
                '-fuzz',
                '1%',
                '-trim',
                '+repage',
                '-resize',
                '148x148',
                '-background',
                '#0b0e16',
                '-gravity',
                'center',
                '-extent',
                '192x192',
                '-alpha',
                'remove',
                '-alpha',
                'off',
                path.join(iconsDir, 'maskable-192.png'),
              ]);
              execFileSync('convert', [
                rootLogo,
                '-fuzz',
                '1%',
                '-trim',
                '+repage',
                '-resize',
                '144x144',
                '-background',
                '#0b0e16',
                '-gravity',
                'center',
                '-extent',
                '180x180',
                '-alpha',
                'remove',
                '-alpha',
                'off',
                path.join(iconsDir, 'apple-touch-icon.png'),
              ]);
            } catch {
              fs.copyFileSync(rootLogo, publicLogo);
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('/src/data/yapper')) {
              return 'collectibles-data';
            }
            if (id.includes('node_modules')) {
              if (id.includes('/firebase/') || id.includes('@firebase/')) {
                return 'vendor-firebase';
              }
              if (id.includes('/motion/') || id.includes('/framer-motion/')) {
                return 'vendor-motion';
              }
              if (id.includes('/lucide-react/')) {
                return 'vendor-icons';
              }
              if (id.includes('/react-dom/') || id.includes('/react/')) {
                return 'vendor-react';
              }
            }
            return undefined;
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
