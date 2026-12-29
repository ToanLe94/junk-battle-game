import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * `import VERSION from 'virtual:version'`: a fingerprint of the rules, the messages and the numbers. The page and the server
 * each work out the same match, so they compare this before they start.
 */
function version(): Plugin {
  const id = '\0virtual:version';
  return {
    name: 'version',
    resolveId: (asked) => (asked === 'virtual:version' ? id : undefined),
    load(asked) {
      if (asked !== id) return undefined;
      const hash = createHash('sha256');
      for (const folder of ['src/game/', 'src/net/', 'data/']) {
        const path = fileURLToPath(new URL(folder, import.meta.url));
        for (const name of readdirSync(path, { recursive: true, encoding: 'utf8' }).map((n) => n.replaceAll('\\', '/')).sort()) {
          if (!statSync(path + name).isFile()) continue;
          this.addWatchFile(path + name);
          hash.update(readFileSync(path + name, 'utf8').replaceAll('\r\n', '\n'));
        }
      }
      return `export default '${hash.digest('hex').slice(0, 12)}';`;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [version()],
  assetsInclude: ['**/*.glb'], // car models: the game asks for their address, the tests for their bytes
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  // Some tests drive around for minutes. That takes seconds when all of them share the processor.
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 20_000 },
});
