import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Load .env so env.ts requireEnv() doesn't throw during unit tests
    envFile: '.env',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts'],
    },
    // Integration tests require a real DB — run unit tests by default
    // PostgreSQL integration tests run only through npm run test:integration.
  },
});
