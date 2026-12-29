import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // The narrator's recordings stay separate files, loaded one by one when they are spoken.
    assetsInlineLimit: (file, content) => !file.endsWith('.mp3') && content.length < 100000,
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
