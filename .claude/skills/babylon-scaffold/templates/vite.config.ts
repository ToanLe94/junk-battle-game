import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  // Havok ships a .wasm file that Vite's dependency pre-bundling breaks.
  optimizeDeps: { exclude: ['@babylonjs/havok'] },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});
