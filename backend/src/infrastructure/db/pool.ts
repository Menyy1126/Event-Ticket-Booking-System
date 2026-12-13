/**
 * PostgreSQL connection pool — singleton.
 *
 * This is the ONLY place where a pg.Pool is created.
 * No module creates a new Pool or Client independently.
 * (AGENTS.md §11.2; ARCHITECTURE.md §7.2)
 */

import { Pool } from 'pg';
import { config } from '../../config/env';
import { logger } from '../logging/logger';

const pool = new Pool({
  connectionString: config.databaseUrl,
  max: config.databasePoolMax,
  idleTimeoutMillis: config.databaseIdleTimeoutMs,
  connectionTimeoutMillis: config.databaseConnectionTimeoutMs,
});

pool.on('error', (err) => {
  // Do not log driver messages because they can include connection details.
  logger.error('Unexpected idle PostgreSQL client error', {
    operation: 'database.pool',
    errorCode: 'code' in err ? String(err.code) : undefined,
  });
});

/** Runs a lightweight query to confirm PostgreSQL is reachable. */
export async function checkDatabaseConnection(): Promise<void> {
  await pool.query('SELECT 1');
}

export default pool;
