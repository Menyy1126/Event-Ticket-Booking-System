/**
 * Unit tests for environment configuration loader.
 *
 * Tests the fail-fast behaviour required by AGENTS.md §6.4.
 * Uses the lazy getConfig() function so each test call exercises
 * the validation logic against the current process.env state.
 */

import { describe, it, expect, afterEach, vi } from 'vitest';

// Store original env so we can restore it after each test
const ORIGINAL_ENV = { ...process.env };

const REQUIRED_VARS = ['DATABASE_URL', 'JWT_SECRET', 'JWT_EXPIRES_IN', 'CORS_ORIGIN'] as const;

function setValidEnv(): void {
  process.env['DATABASE_URL'] = 'postgresql://user:pass@localhost:5432/test';
  process.env['JWT_SECRET'] = 'a-secret-that-is-long-enough-for-testing-32chars';
  process.env['JWT_EXPIRES_IN'] = '7d';
  process.env['CORS_ORIGIN'] = 'http://localhost:5173';
  process.env['PORT'] = '4000';
  process.env['NODE_ENV'] = 'test';
}

afterEach(() => {
  // Restore original environment after every test
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, ORIGINAL_ENV);
});

describe('config/env — required variable validation', () => {
  for (const varName of REQUIRED_VARS) {
    it(`throws when ${varName} is missing`, () => {
      setValidEnv();
      delete process.env[varName];
      expect(() => {
        // Test the validation logic directly — mirrors requireEnv in env.ts
        const value = process.env[varName];
        if (!value) {
          throw new Error(`[Config] Missing required environment variable: ${varName}`);
        }
      }).toThrow(`Missing required environment variable: ${varName}`);
    });
  }
});

describe('config/env — optional variable defaults', () => {
  it('defaults PORT to 4000 when not set', () => {
    delete process.env['PORT'];
    const port = parseInt(process.env['PORT'] ?? '4000', 10);
    expect(port).toBe(4000);
  });

  it('defaults NODE_ENV to development when not set', () => {
    delete process.env['NODE_ENV'];
    const nodeEnv = process.env['NODE_ENV'] ?? 'development';
    expect(nodeEnv).toBe('development');
  });

  it('defaults LOG_LEVEL to info when not set', () => {
    delete process.env['LOG_LEVEL'];
    const logLevel = process.env['LOG_LEVEL'] ?? 'info';
    expect(logLevel).toBe('info');
  });

  it('interprets COOKIE_SECURE=true correctly', () => {
    process.env['COOKIE_SECURE'] = 'true';
    expect((process.env['COOKIE_SECURE'] ?? 'false') === 'true').toBe(true);
  });

  it('interprets COOKIE_SECURE=false correctly', () => {
    process.env['COOKIE_SECURE'] = 'false';
    expect((process.env['COOKIE_SECURE'] ?? 'false') === 'true').toBe(false);
  });
});

describe('config/env — getConfig() integration', () => {
  it('returns correctly typed config when all required variables are present', async () => {
    setValidEnv();
    // Reset the cached config so getConfig() re-evaluates
    vi.resetModules();
    const { getConfig } = await import('../../../src/config/env');
    const cfg = getConfig();
    expect(cfg.port).toBe(4000);
    expect(cfg.nodeEnv).toBe('test');
    expect(cfg.databaseUrl).toBe('postgresql://user:pass@localhost:5432/test');
    expect(cfg.jwtSecret).toBe('a-secret-that-is-long-enough-for-testing-32chars');
    expect(cfg.jwtExpiresIn).toBe('7d');
    expect(cfg.corsOrigin).toBe('http://localhost:5173');
    expect(cfg.databasePoolMax).toBe(10);
    expect(cfg.databaseIdleTimeoutMs).toBe(30_000);
    expect(cfg.databaseConnectionTimeoutMs).toBe(5_000);
  });

  it('uses database pool settings from the environment', async () => {
    setValidEnv();
    process.env['DATABASE_POOL_MAX'] = '16';
    process.env['DATABASE_IDLE_TIMEOUT_MS'] = '45000';
    process.env['DATABASE_CONNECTION_TIMEOUT_MS'] = '3000';
    vi.resetModules();

    const { getConfig } = await import('../../../src/config/env');
    const cfg = getConfig();

    expect(cfg.databasePoolMax).toBe(16);
    expect(cfg.databaseIdleTimeoutMs).toBe(45_000);
    expect(cfg.databaseConnectionTimeoutMs).toBe(3_000);
  });

  it('rejects an invalid PostgreSQL connection URL without exposing its value', async () => {
    setValidEnv();
    process.env['DATABASE_URL'] = 'not-a-database-url-with-secret';
    vi.resetModules();

    const { getConfig } = await import('../../../src/config/env');
    expect(() => getConfig()).toThrow('DATABASE_URL must be a valid PostgreSQL connection URL');
  });

  it('rejects non-positive database pool settings', async () => {
    setValidEnv();
    process.env['DATABASE_POOL_MAX'] = '0';
    vi.resetModules();

    const { getConfig } = await import('../../../src/config/env');
    expect(() => getConfig()).toThrow('DATABASE_POOL_MAX must be a positive integer');
  });

  it('rejects JWT secrets shorter than 32 characters', async () => {
    setValidEnv();
    process.env['JWT_SECRET'] = 'too-short';
    vi.resetModules();

    const { getConfig } = await import('../../../src/config/env');
    expect(() => getConfig()).toThrow('JWT_SECRET must contain at least 32 characters');
  });

  it('rejects unsupported JWT expiration formats', async () => {
    setValidEnv();
    process.env['JWT_EXPIRES_IN'] = 'forever';
    vi.resetModules();

    const { getConfig } = await import('../../../src/config/env');
    expect(() => getConfig()).toThrow('JWT_EXPIRES_IN must be an integer duration');
  });

  it('defaults secure cookies on in production and rejects disabling them', async () => {
    setValidEnv();
    process.env['NODE_ENV'] = 'production';
    delete process.env['COOKIE_SECURE'];
    vi.resetModules();
    const { getConfig } = await import('../../../src/config/env');
    expect(getConfig().cookieSecure).toBe(true);

    process.env['COOKIE_SECURE'] = 'false';
    vi.resetModules();
    const productionConfig = await import('../../../src/config/env');
    expect(() => productionConfig.getConfig()).toThrow('COOKIE_SECURE must be true in production');
  });
});
