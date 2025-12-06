/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  globalTeardown: '<rootDir>/tests/globalTeardown.ts',
  setupFilesAfterEnv: ['<rootDir>/tests/setupAfterEnv.ts'],
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: ['**/?(*.)+(spec|test).ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  setupFiles: ['dotenv/config'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json', diagnostics: true }],
  },
  coverageDirectory: '<rootDir>/coverage',
  collectCoverageFrom: [
    'src/**/*.ts',
    // Exclude non-critical or infra files from coverage calculation
    '!src/server.ts',
    '!src/config/**',
    '!src/jobs/**',
    '!src/workers/**',
    '!src/services/mock**.ts',
    '!src/services/localStorageAdapter.ts',
    '!src/services/azureOpenAIService.ts',
    '!src/services/azureSTTService.ts',
  ],
  coverageThreshold: {
    // Enforce thresholds on critical paths per plan (Queue and Processing pipeline)
    './src/services/queueService.ts': {
      lines: 80,
      statements: 80,
      functions: 80,
      branches: 60,
    },
    './src/services/speechProcessingService.ts': {
      lines: 80,
      statements: 80,
      functions: 80,
      branches: 60,
    },
    './src/services/azureStorageService.ts': {
      lines: 60,
      statements: 60,
      functions: 60,
      branches: 50,
    },
  },
};
