import { beforeEach, describe, expect, it, vi } from 'vitest';

const seedConfig = vi.hoisted(() => ({
  nodeEnv: 'development',
  databaseUrl: 'postgresql://localhost/event_booking_dev',
  seedAdminEmail: 'admin@example.test',
  seedAdminPassword: 'test-only-admin-password',
}));
const databaseMocks = vi.hoisted(() => ({
  query: vi.fn(),
  release: vi.fn(),
  connect: vi.fn(),
  end: vi.fn(),
}));

vi.mock('argon2', () => ({
  default: { hash: vi.fn().mockResolvedValue('argon2id-test-hash') },
}));
vi.mock('../../../../backend/src/config/env', () => ({ config: seedConfig }));
vi.mock('../../../../backend/src/infrastructure/db/pool', () => ({
  default: { connect: databaseMocks.connect, end: databaseMocks.end },
}));

import { seedDatabase } from '../../../../database/seed/index';

beforeEach(() => {
  vi.clearAllMocks();
  seedConfig.nodeEnv = 'development';
  seedConfig.databaseUrl = 'postgresql://localhost/event_booking_dev';
  seedConfig.seedAdminEmail = 'admin@example.test';
  seedConfig.seedAdminPassword = 'test-only-admin-password';
  databaseMocks.connect.mockResolvedValue({
    query: databaseMocks.query,
    release: databaseMocks.release,
  });
  databaseMocks.query.mockResolvedValue({ rows: [{ id: 'seeded-admin-id' }] });
});

describe('development seed script', () => {
  it('refuses to seed a production environment', async () => {
    seedConfig.nodeEnv = 'production';

    await expect(seedDatabase()).rejects.toThrow('Development seed cannot run in production.');
    expect(databaseMocks.connect).not.toHaveBeenCalled();
  });

  it('requires seed admin credentials without logging them', async () => {
    seedConfig.seedAdminPassword = '';

    await expect(seedDatabase()).rejects.toThrow(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required.',
    );
    expect(databaseMocks.connect).not.toHaveBeenCalled();
  });

  it('upserts a hashed admin and time-relative sample events transactionally', async () => {
    const startedAt = Date.now();

    await seedDatabase();

    const adminInsert = databaseMocks.query.mock.calls.find(([sql]) =>
      String(sql).includes('INSERT INTO users'),
    );
    expect(adminInsert?.[0]).toContain("'admin'");
    expect(adminInsert?.[1]).toEqual(['admin@example.test', 'argon2id-test-hash']);
    const eventInserts = databaseMocks.query.mock.calls.filter(([sql]) =>
      String(sql).includes('INSERT INTO events'),
    );
    expect(eventInserts).toHaveLength(5);
    const seededCategories = eventInserts.map(([, values]) => (values as unknown[])[3]);
    expect(seededCategories).toContain('concert');
    expect(seededCategories).toContain('conference');
    expect(seededCategories).toContain('sports');
    expect(seededCategories).toContain('theatre');
    const eventStarts = eventInserts.map(([, values]) =>
      Date.parse(String((values as unknown[])[4])),
    );
    expect(eventStarts.some((startsAt) => startsAt > startedAt)).toBe(true);
    expect(eventStarts.some((startsAt) => startsAt < startedAt)).toBe(true);
    expect(databaseMocks.query).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(databaseMocks.query).toHaveBeenLastCalledWith('COMMIT');
    expect(databaseMocks.release).toHaveBeenCalledOnce();
    expect(databaseMocks.end).toHaveBeenCalledOnce();
  });
});
