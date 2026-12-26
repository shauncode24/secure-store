// Makes the app installable and able to run offline: the manifest, icons and theme colour from
// colors.css, and a service worker that precaches exactly this build.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { readColors, token } from './colors.ts';
import { icon } from './icon.ts';

const COLORS = 'src/styles/colors.css';
const WORKER = 'src/pwa/sw.js';
const ICONS = { 'icons/icon-180.png': 180, 'icons/icon-192.png': 192, 'icons/icon-512.png': 512 };

function assets(): Record<string, string | Buffer> {
  const { light } = readColors(readFileSync(COLORS, 'utf8'));
  const background = token(light, 'bg');
  const manifest = {
    name: 'Secure Store',
    short_name: 'Secure Store',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: background,
    theme_color: background,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
  return {
    'manifest.webmanifest': JSON.stringify(manifest, null, 2),
    ...Object.fromEntries(Object.entries(ICONS).map(([name, size]) => [name, icon(size, light)])),
  };
}

export function pwa(): Plugin {
  return {
    name: 'secure-store-pwa',

    transformIndexHtml() {
      const { light, dark } = readColors(readFileSync(COLORS, 'utf8'));
      const themeColor = (scheme: string, content: string) => ({
        tag: 'meta',
        attrs: { name: 'theme-color', media: `(prefers-color-scheme: ${scheme})`, content },
        injectTo: 'head' as const,
      });
      return [themeColor('light', token(light, 'bg')), themeColor('dark', token(dark, 'bg'))];
    },

    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = request.url?.slice(1) ?? '';
        const body = name === 'manifest.webmanifest' || name in ICONS ? assets()[name] : undefined;
        if (body === undefined) {
          next();
          return;
        }
        const type = name.endsWith('.png') ? 'image/png' : 'application/manifest+json';
        response.setHeader('Content-Type', type);
        response.end(body);
      });
    },

    generateBundle: {
      // After Vite has added index.html and the CSS to the bundle.
      order: 'post',
      handler(_options, bundle) {
        const generated = assets();
        for (const [fileName, source] of Object.entries(generated)) {
          this.emitFile({ type: 'asset', fileName, source });
        }
        const files = new Map<string, string | Uint8Array>(Object.entries(generated));
        for (const [name, item] of Object.entries(bundle)) {
          files.set(name, item.type === 'chunk' ? item.code : item.source);
        }
        // Cloudflare Pages redirects /index.html to /, so the page is cached as /.
        const paths = [...files.keys()].map((n) => (n === 'index.html' ? '/' : `/${n}`)).sort();
        const hash = createHash('sha256');
        hash.update(readFileSync(WORKER, 'utf8').replaceAll('\r\n', '\n'));
        for (const name of [...files.keys()].sort()) {
          hash.update(name).update(files.get(name) ?? '');
        }
        const version = hash.digest('hex').slice(0, 12);
        const source = readFileSync(WORKER, 'utf8')
          .replace("'__VERSION__'", JSON.stringify(version))
          .replace("['__FILES__']", JSON.stringify(paths));
        this.emitFile({ type: 'asset', fileName: 'sw.js', source });
        this.info(`Secure Store build ${version}`);
      },
    },
  };
}
