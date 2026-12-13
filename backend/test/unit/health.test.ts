import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { checkDatabaseConnection } from '../../src/infrastructure/db/pool';
import app from '../../src/app';

vi.mock('../../src/infrastructure/db/pool', () => ({
  default: { query: vi.fn() },
  checkDatabaseConnection: vi.fn(),
}));
vi.mock('../../src/config/env', () => ({
  config: { corsOrigin: 'http://localhost:5173' },
}));

describe('GET /health', () => {
  afterEach(() => vi.mocked(checkDatabaseConnection).mockReset());

  it('reports success when PostgreSQL is reachable', async () => {
    vi.mocked(checkDatabaseConnection).mockResolvedValueOnce(undefined);

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', database: 'ok' });
  });

  it('returns an unavailable status without database details when PostgreSQL is down', async () => {
    vi.mocked(checkDatabaseConnection).mockRejectedValueOnce(
      new Error('connection string contains secret'),
    );

    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ status: 'error', database: 'unavailable' });
    expect(response.text).not.toContain('secret');
  });
});
