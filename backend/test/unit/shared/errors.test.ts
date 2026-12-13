/**
 * Unit tests for domain error classes and PostgreSQL error mapper.
 *
 * Verifies each error carries the correct HTTP status code and error code
 * as defined in API.md §10.2. (AGENTS.md §9.1)
 */

import { describe, it, expect } from 'vitest';
import {
  AppError,
  ValidationError,
  AuthenticationError,
  InvalidCredentialsError,
  ForbiddenError,
  BookingOwnerError,
  NotFoundError,
  DuplicateEmailError,
  DuplicateEventCodeError,
  InsufficientSeatsError,
  EventAlreadyStartedError,
  BookingAlreadyCancelledError,
  ConflictError,
  DatabaseError,
} from '../../../src/shared/errors/index';
import { mapPgError } from '../../../src/shared/errors/pg-error-map';

describe('Domain error classes', () => {
  const cases = [
    { Class: ValidationError, args: ['msg'], status: 400, code: 'VALIDATION_ERROR' },
    { Class: AuthenticationError, args: [], status: 401, code: 'AUTHENTICATION_REQUIRED' },
    { Class: InvalidCredentialsError, args: [], status: 401, code: 'INVALID_CREDENTIALS' },
    { Class: ForbiddenError, args: [], status: 403, code: 'FORBIDDEN' },
    { Class: BookingOwnerError, args: [], status: 403, code: 'BOOKING_OWNER_REQUIRED' },
    { Class: NotFoundError, args: [], status: 404, code: 'RESOURCE_NOT_FOUND' },
    { Class: DuplicateEmailError, args: [], status: 409, code: 'DUPLICATE_EMAIL' },
    { Class: DuplicateEventCodeError, args: [], status: 409, code: 'DUPLICATE_EVENT_CODE' },
    { Class: InsufficientSeatsError, args: [], status: 409, code: 'INSUFFICIENT_SEATS' },
    { Class: EventAlreadyStartedError, args: [], status: 409, code: 'EVENT_ALREADY_STARTED' },
    {
      Class: BookingAlreadyCancelledError,
      args: [],
      status: 409,
      code: 'BOOKING_ALREADY_CANCELLED',
    },
    { Class: ConflictError, args: ['conflict msg'], status: 409, code: 'CONFLICT' },
    { Class: DatabaseError, args: [], status: 500, code: 'DATABASE_ERROR' },
  ] as const;

  for (const { Class, args, status, code } of cases) {
    it(`${Class.name} has status ${status} and code ${code}`, () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const err = new (Class as any)(...args) as AppError;
      expect(err.statusCode).toBe(status);
      expect(err.code).toBe(code);
      expect(err instanceof AppError).toBe(true);
    });
  }

  it('ValidationError carries details array', () => {
    const details = [{ field: 'email', message: 'Invalid email' }];
    const err = new ValidationError('Validation failed', details);
    expect(err.details).toEqual(details);
  });
});

describe('mapPgError', () => {
  it('maps users_email_unique constraint violation to DuplicateEmailError', () => {
    const pgErr = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'users_email_unique',
    });
    const result = mapPgError(pgErr);
    expect(result).toBeInstanceOf(DuplicateEmailError);
  });

  it('maps events_event_code_unique constraint violation to DuplicateEventCodeError', () => {
    const pgErr = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'events_event_code_unique',
    });
    const result = mapPgError(pgErr);
    expect(result).toBeInstanceOf(DuplicateEventCodeError);
  });

  it('returns null for non-unique-violation errors', () => {
    const pgErr = Object.assign(new Error('other'), { code: '23502' });
    expect(mapPgError(pgErr)).toBeNull();
  });

  it('returns null for unknown constraint names', () => {
    const pgErr = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'some_other_constraint',
    });
    expect(mapPgError(pgErr)).toBeNull();
  });
});
