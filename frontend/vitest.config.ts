import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      reportsDirectory: 'coverage',
      lines: 80,
      functions: 80,
      statements: 80,
      branches: 70
    }
  }
});
