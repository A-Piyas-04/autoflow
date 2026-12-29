import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 100000,
    reportCompressedSize: true,
    // Three is one deliberate chunk: it changes rarely, so returning players keep it cached.
    chunkSizeWarningLimit: 800,
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
