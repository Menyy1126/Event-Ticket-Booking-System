import { afterEach, describe, expect, it, vi } from 'vitest';

const clientMocks = vi.hoisted(() => ({
  connect: vi.fn(),
  query: vi.fn(),
  end: vi.fn(),
  constructor: vi.fn(),
}));

vi.mock('pg', () => ({
  Client: class {
    constructor(options: unknown) {
      clientMocks.constructor(options);
    }
    connect = clientMocks.connect;
    query = clientMocks.query;
    end = clientMocks.end;
  },
}));

import {
  getIsolatedTestDatabaseName,
  verifyTestDatabaseIdentity,
} from '../../../test/fixtures/test-database';

afterEach(() => vi.resetAllMocks());

describe('test database safety checks', () => {
  it('accepts only PostgreSQL URLs naming a test database', () => {
    expect(getIsolatedTestDatabaseName('postgresql://u:p@localhost:5432/event_booking_test')).toBe(
      'event_booking_test',
    );
    expect(getIsolatedTestDatabaseName('postgresql://u:p@localhost:5432/event_booking')).toBeNull();
    expect(getIsolatedTestDatabaseName('not-a-url')).toBeNull();
    expect(getIsolatedTestDatabaseName(undefined)).toBeNull();
  });

  it('checks connected database identity before migrations and always closes the client', async () => {
    clientMocks.connect.mockResolvedValueOnce(undefined);
    clientMocks.query.mockResolvedValueOnce({
      rows: [
        {
          database_name: 'event_booking_test',
          role_name: 'event_booking_test_user',
          database_create: true,
          schema_create: true,
          schema_usage: true,
        },
      ],
    });
    clientMocks.end.mockResolvedValueOnce(undefined);

    await expect(
      verifyTestDatabaseIdentity(
        'postgresql://event_booking_test_user:p@localhost:5432/event_booking_test',
      ),
    ).resolves.toBeUndefined();
    expect(clientMocks.query).toHaveBeenCalledWith(
      expect.stringContaining('has_database_privilege'),
    );
    expect(clientMocks.end).toHaveBeenCalledOnce();
  });

  it('rejects a connected database that does not match the test URL before migrations', async () => {
    clientMocks.connect.mockResolvedValueOnce(undefined);
    clientMocks.query.mockResolvedValueOnce({
      rows: [
        {
          database_name: 'event_booking_prod',
          role_name: 'event_booking_test_user',
          database_create: true,
          schema_create: true,
          schema_usage: true,
        },
      ],
    });
    clientMocks.end.mockResolvedValueOnce(undefined);

    await expect(
      verifyTestDatabaseIdentity(
        'postgresql://event_booking_test_user:p@localhost:5432/event_booking_test',
      ),
    ).rejects.toThrow(
      'Connected PostgreSQL identity or migration permissions do not match the dedicated test configuration.',
    );
    expect(clientMocks.end).toHaveBeenCalledOnce();
  });

  it('rejects non-test database names without connecting', async () => {
    await expect(
      verifyTestDatabaseIdentity('postgresql://u:p@localhost:5432/event_booking'),
    ).rejects.toThrow('TEST_DATABASE_URL must name a dedicated database ending in _test.');
    expect(clientMocks.connect).not.toHaveBeenCalled();
  });

  it('rejects a test database connected under a different role', async () => {
    clientMocks.connect.mockResolvedValueOnce(undefined);
    clientMocks.query.mockResolvedValueOnce({
      rows: [
        {
          database_name: 'event_booking_test',
          role_name: 'postgres',
          database_create: true,
          schema_create: true,
          schema_usage: true,
        },
      ],
    });
    clientMocks.end.mockResolvedValueOnce(undefined);

    await expect(
      verifyTestDatabaseIdentity(
        'postgresql://event_booking_test_user:p@localhost:5432/event_booking_test',
      ),
    ).rejects.toThrow(
      'Connected PostgreSQL identity or migration permissions do not match the dedicated test configuration.',
    );
    expect(clientMocks.end).toHaveBeenCalledOnce();
  });
});
