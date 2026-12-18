import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    // 骨組みの段階ではテストがないため。最初の機能のテストを置いたら外す
    passWithNoTests: true,
    // JUnit XML はトレーサビリティの確認（テスト名の ID の照合）に使う
    reporters: ['default', 'junit'],
    outputFile: { junit: 'reports/junit.xml' },
  },
});
