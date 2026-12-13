/**
 * PostgreSQL error code mapper.
 *
 * Maps pg driver errors to domain errors so services receive
 * typed domain errors instead of raw database exceptions.
 * (AGENTS.md §11.7; DATABASE.md §8.1)
 */

import type { DatabaseError } from 'pg';
import { DuplicateEmailError, DuplicateEventCodeError } from './index';

/** PostgreSQL error code for unique constraint violation */
const PG_UNIQUE_VIOLATION = '23505';

/**
 * Maps a pg DatabaseError to a domain error where applicable.
 * Returns null if no mapping applies — the caller must handle or rethrow.
 */
export function mapPgError(error: unknown): Error | null {
  const pgErr = error as DatabaseError;
  if (pgErr.code !== PG_UNIQUE_VIOLATION) return null;

  const constraint = pgErr.constraint ?? '';

  if (constraint === 'users_email_unique') {
    return new DuplicateEmailError();
  }

  if (constraint === 'events_event_code_unique') {
    return new DuplicateEventCodeError();
  }

  return null;
}

/**
 * Throws a domain error if the pg error maps to one,
 * otherwise rethrows the original error unchanged.
 */
export function throwMappedPgError(error: unknown): never {
  const mapped = mapPgError(error);
  if (mapped) throw mapped;
  throw error;
}
