/**
 * Unit tests for the withTransaction helper.
 *
 * Verifies COMMIT on success, ROLLBACK on error, and always-release behaviour.
 * Uses a mock pool client. (AGENTS.md §11.3; DATABASE.md §14.1)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { withTransaction } from '../../../src/infrastructure/db/transaction';
import type { Pool, PoolClient } from 'pg';

function makeMockClient(): PoolClient & { release: ReturnType<typeof vi.fn> } {
  return {
    query: vi.fn().mockResolvedValue({ rows: [] }),
    release: vi.fn(),
  } as unknown as PoolClient & { release: ReturnType<typeof vi.fn> };
}

function makeMockPool(client: PoolClient): Pool {
  return {
    connect: vi.fn().mockResolvedValue(client),
  } as unknown as Pool;
}

describe('withTransaction', () => {
  let client: ReturnType<typeof makeMockClient>;
  let pool: Pool;

  beforeEach(() => {
    client = makeMockClient();
    pool = makeMockPool(client);
  });

  it('issues BEGIN and COMMIT on success', async () => {
    await withTransaction(pool, async () => 'result');

    expect(client.query).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(client.query).toHaveBeenNthCalledWith(2, 'COMMIT');
  });

  it('returns the callback result on success', async () => {
    const result = await withTransaction(pool, async () => 42);
    expect(result).toBe(42);
  });

  it('issues ROLLBACK when the callback throws', async () => {
    const error = new Error('Something went wrong');

    await expect(
      withTransaction(pool, async () => {
        throw error;
      }),
    ).rejects.toThrow('Something went wrong');

    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  });

  it('does NOT issue COMMIT when the callback throws', async () => {
    await expect(
      withTransaction(pool, async () => {
        throw new Error('fail');
      }),
    ).rejects.toThrow();

    const calls = (client.query as ReturnType<typeof vi.fn>).mock.calls as string[][];
    const commitCalled = calls.some((args) => args[0] === 'COMMIT');
    expect(commitCalled).toBe(false);
  });

  it('always releases the client — success path', async () => {
    await withTransaction(pool, async () => 'ok');
    expect(client.release).toHaveBeenCalledOnce();
  });

  it('always releases the client — error path', async () => {
    await expect(
      withTransaction(pool, async () => {
        throw new Error('fail');
      }),
    ).rejects.toThrow();

    expect(client.release).toHaveBeenCalledOnce();
  });

  it('preserves the transaction error when rollback also fails', async () => {
    const transactionError = new Error('transaction failed');
    (client.query as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(new Error('rollback failed'));

    await expect(
      withTransaction(pool, async () => {
        throw transactionError;
      }),
    ).rejects.toBe(transactionError);
    expect(client.release).toHaveBeenCalledOnce();
    expect(client.release).toHaveBeenCalledWith(expect.any(Error));
  });

  it('passes the client to the callback', async () => {
    const receivedClients: unknown[] = [];
    await withTransaction(pool, async (c) => {
      receivedClients.push(c);
    });
    expect(receivedClients[0]).toBe(client);
  });
});
