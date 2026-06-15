import { defineConfig } from 'vite';

// host: true exposes the dev server on the local network (same as `--host`),
// so you can open the printed Network URL on your phone.
export default defineConfig({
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
});
