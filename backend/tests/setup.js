// Jest setup file for backend tests

// Global test timeout
jest.setTimeout(30000);

// Mock console.log in tests to reduce noise
if (process.env.NODE_ENV === 'test') {
  global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
}

// Add global test utilities
global.testUtils = {
  // Helper functions for tests can be added here
};