import { defineConfig } from 'vite';

// host: true exposes the dev server on the local network (same as `--host`).
// base './' makes the production build use relative asset paths so it works when
// served from a sub-path (GitHub Pages at /eterwolf-runner/).
export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  server: {
    host: true,
    port: 5180,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 5180,
    strictPort: true,
  },
}));
