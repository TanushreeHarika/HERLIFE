import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { handleTrafficRequest } from './api/traffic';

type MiddlewareReq = {
  method?: string;
  url?: string;
  on(event: string, cb: (chunk: unknown) => void): void;
};

type MiddlewareRes = {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body: string): void;
};

function attachTrafficMiddleware(
  middlewares: { use: (route: string, fn: (req: MiddlewareReq, res: MiddlewareRes, next: () => void) => void) => void },
  getApiKey: () => string | undefined,
) {
  middlewares.use('/api/traffic', (req, res, next) => {
    const method = (req.method || 'GET').toUpperCase();

    const sendJson = (status: number, body: unknown, cacheControl: string) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', cacheControl);
      res.end(JSON.stringify(body));
    };

    if (method === 'GET') {
      const parsed = new URL(req.url || '/', 'http://localhost');
      void handleTrafficRequest(parsed.searchParams.get('lat'), parsed.searchParams.get('lng'), getApiKey())
        .then(result => sendJson(result.status, result.body, result.cacheControl))
        .catch(() => sendJson(500, { error: 'Unexpected server error.' }, 'no-store'));
      return;
    }

    if (method === 'POST') {
      let rawBody = '';
      req.on('data', chunk => {
        rawBody += String(chunk);
        if (rawBody.length > 10_000) {
          sendJson(413, { error: 'Request body too large.' }, 'no-store');
        }
      });
      req.on('end', () => {
        let payload: { lat?: unknown; lng?: unknown } = {};
        try {
          payload = JSON.parse(rawBody || '{}') as { lat?: unknown; lng?: unknown };
        } catch {
          sendJson(400, { error: 'Invalid JSON request body.' }, 'no-store');
          return;
        }
        void handleTrafficRequest(payload.lat, payload.lng, getApiKey())
          .then(result => sendJson(result.status, result.body, result.cacheControl))
          .catch(() => sendJson(500, { error: 'Unexpected server error.' }, 'no-store'));
      });
      return;
    }

    next();
  });
}

function tomtomTrafficApiPlugin(): Plugin {
  let envKey: string | undefined;
  return {
    name: 'herlife-tomtom-traffic-api',
    configResolved(config) {
      // Load ALL env keys (including server-only TOMTOM_API_KEY without VITE_ prefix).
      // TOMTOM_API_KEY is NEVER exposed to client bundles.
      const env = loadEnv(config.mode, config.root, '');
      envKey = env.TOMTOM_API_KEY;
    },
    configureServer(server) {
      attachTrafficMiddleware(server.middlewares, () => envKey);
    },
    configurePreviewServer(server) {
      attachTrafficMiddleware(server.middlewares, () => envKey);
    },
  };
}

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5174,
    strictPort: true,
  },
  plugins: [
    tomtomTrafficApiPlugin(),
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: 'script',
      registerType: 'autoUpdate',
      devOptions: { enabled: true, type: 'module' },
      includeAssets: ['favicon.svg', 'mascot/*.svg', 'illustrations/*.svg'],
      manifest: {
        name: 'HERLIFE',
        short_name: 'HERLIFE',
        description: 'Everything that matters to her, in one little space.',
        theme_color: '#780830',
        background_color: '#FFF0F6',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['motion'],
          'vendor-query': ['@tanstack/react-query'],
          'vendor-supabase': ['@supabase/supabase-js'],
          'vendor-forms': ['react-hook-form', 'zod', '@hookform/resolvers'],
          'vendor-date': ['date-fns'],
          'vendor-charts': ['recharts'],
          'vendor-dexie': ['dexie', 'dexie-react-hooks'],
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
});
