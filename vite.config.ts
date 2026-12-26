import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { pwa } from './build/pwa.ts';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pwa()],
  build: {
    // No source maps in the deployed build: less to audit, nothing extra served.
    sourcemap: false,
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    // Node has WebCrypto built in, which the crypto tests in Phase 1 need.
    environment: 'node',
  },
});
