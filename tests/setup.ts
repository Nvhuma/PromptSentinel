import '@testing-library/jest-dom';
import { TextEncoder, TextDecoder } from 'util';

// Polyfill for Node.js environment
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder as any;

// Mock environment variables for testing
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-session-secret-for-testing-only';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test_db';

// Mock crypto.randomBytes for consistent testing
const crypto = require('crypto');
const originalRandomBytes = crypto.randomBytes;
let mockRandomBytesCount = 0;

crypto.randomBytes = jest.fn().mockImplementation((size: number) => {
  mockRandomBytesCount++;
  // Return predictable values for testing
  const buffer = Buffer.alloc(size);
  for (let i = 0; i < size; i++) {
    buffer[i] = (mockRandomBytesCount + i) % 256;
  }
  return buffer;
});

// Reset mock between tests
beforeEach(() => {
  mockRandomBytesCount = 0;
  crypto.randomBytes.mockClear();
});

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Setup fetch mock for browser APIs
global.fetch = jest.fn();

// Mock window.location for client-side tests (simplified)
(global as any).window = {
  location: {
    href: 'http://localhost:3000',
    origin: 'http://localhost:3000',
    pathname: '/',
    search: '',
    hash: '',
  },
};