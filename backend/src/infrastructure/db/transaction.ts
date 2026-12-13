/**
 * Transaction helper.
 *
 * Wraps a callback in a BEGIN/COMMIT/ROLLBACK block.
 * Always releases the client in a finally block to prevent connection leaks.
 *
 * Usage:
 *   const result = await withTransaction(pool, async (client) => {
 *     // ... parameterized queries using client ...
 *     return result;
 *   });
 *
 * (AGENTS.md §11.3; DATABASE.md §14.1)
 */

import type { Pool, PoolClient } from 'pg';

export async function withTransaction<T>(
  pool: Pool,
  callback: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  let releaseError: Error | undefined;
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      releaseError = new Error('Transaction rollback failed; discarding the database client.');
    }
    throw error;
  } finally {
    client.release(releaseError);
  }
}
