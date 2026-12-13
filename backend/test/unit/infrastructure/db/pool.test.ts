import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const pool = { on: vi.fn(), query: vi.fn() };
  return { pool, poolConstructor: vi.fn(() => pool) };
});

vi.mock('pg', () => ({ Pool: mocks.poolConstructor }));
vi.mock('../../../../src/config/env', () => ({
  config: {
    databaseUrl: 'postgresql://user:password@localhost:5432/test',
    databasePoolMax: 12,
    databaseIdleTimeoutMs: 20_000,
    databaseConnectionTimeoutMs: 4_000,
  },
}));

import pool, { checkDatabaseConnection } from '../../../../src/infrastructure/db/pool';

describe('PostgreSQL pool', () => {
  it('uses validated environment configuration to create the shared pool', () => {
    expect(mocks.poolConstructor).toHaveBeenCalledWith({
      connectionString: 'postgresql://user:password@localhost:5432/test',
      max: 12,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 4_000,
    });
    expect(pool).toBe(mocks.pool);
  });

  it('checks database reachability with a lightweight query', async () => {
    mocks.pool.query.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] });

    await expect(checkDatabaseConnection()).resolves.toBeUndefined();
    expect(mocks.pool.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('propagates database errors to the caller', async () => {
    const error = new Error('connection failed');
    mocks.pool.query.mockRejectedValueOnce(error);

    await expect(checkDatabaseConnection()).rejects.toBe(error);
  });
});
