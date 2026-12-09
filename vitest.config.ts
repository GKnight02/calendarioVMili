import { defineConfig } from 'vitest/config';

// Config aparte: los tests del Worker corren en Node, sin el plugin de Cloudflare.
export default defineConfig({
  test: {
    include: ['worker/tests/**/*.test.ts', 'src/**/*.test.ts'],
    environment: 'node',
  },
});
