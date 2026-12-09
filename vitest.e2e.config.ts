import { defineConfig } from 'vitest/config';

// Prueba de punta a punta: juega los 25 días en Edge o Chrome sin ventana. Necesita `npm run dev`.
export default defineConfig({
  test: {
    include: ['e2e/**/*.e2e.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 120000,
    hookTimeout: 60000,
  },
});
