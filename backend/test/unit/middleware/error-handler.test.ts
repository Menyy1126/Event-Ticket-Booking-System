/**
 * Unit tests for the central error-handler middleware.
 *
 * Verifies correct HTTP status, error code, and response envelope
 * for every domain error type. (AGENTS.md §9.2; API.md §10.1, §10.2)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { errorHandler } from '../../../src/middleware/error-handler';
import {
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
} from '../../../src/shared/errors/index';

// Set non-production env so stack traces ARE included (testing the conditional)
process.env['NODE_ENV'] = 'test';

function makeMockRes(): Response {
  const json = vi.fn().mockReturnThis();
  const status = vi.fn().mockReturnValue({ json });
  return {
    locals: { requestId: 'test-request-id' },
    status,
    json,
  } as unknown as Response;
}

function makeMockReq(overrides: Partial<Request> = {}): Request {
  return {
    method: 'GET',
    path: '/test',
    ...overrides,
  } as unknown as Request;
}

const mockNext: NextFunction = vi.fn();

describe('errorHandler middleware', () => {
  let req: Request;
  let res: Response;

  beforeEach(() => {
    req = makeMockReq();
    res = makeMockRes();
  });

  const domainErrorCases = [
    { error: new ValidationError('Validation failed'), status: 400, code: 'VALIDATION_ERROR' },
    { error: new AuthenticationError(), status: 401, code: 'AUTHENTICATION_REQUIRED' },
    { error: new InvalidCredentialsError(), status: 401, code: 'INVALID_CREDENTIALS' },
    { error: new ForbiddenError(), status: 403, code: 'FORBIDDEN' },
    { error: new BookingOwnerError(), status: 403, code: 'BOOKING_OWNER_REQUIRED' },
    { error: new NotFoundError('Event'), status: 404, code: 'RESOURCE_NOT_FOUND' },
    { error: new DuplicateEmailError(), status: 409, code: 'DUPLICATE_EMAIL' },
    { error: new DuplicateEventCodeError(), status: 409, code: 'DUPLICATE_EVENT_CODE' },
    { error: new InsufficientSeatsError(), status: 409, code: 'INSUFFICIENT_SEATS' },
    { error: new EventAlreadyStartedError(), status: 409, code: 'EVENT_ALREADY_STARTED' },
    { error: new BookingAlreadyCancelledError(), status: 409, code: 'BOOKING_ALREADY_CANCELLED' },
    { error: new ConflictError('Conflict'), status: 409, code: 'CONFLICT' },
  ];

  for (const { error, status, code } of domainErrorCases) {
    it(`maps ${error.constructor.name} to ${status} with code ${code}`, () => {
      errorHandler(error, req, res, mockNext);

      expect(res.status as ReturnType<typeof vi.fn>).toHaveBeenCalledWith(status);
      const jsonArg = (res.status as ReturnType<typeof vi.fn>).mock.results[0]?.value.json.mock
        .calls[0]?.[0] as { error: { code: string; requestId: string } };
      expect(jsonArg.error.code).toBe(code);
      expect(jsonArg.error.requestId).toBe('test-request-id');
    });
  }

  it('includes details array for ValidationError', () => {
    const details = [{ field: 'email', message: 'Invalid email' }];
    const error = new ValidationError('Validation failed', details);

    errorHandler(error, req, res, mockNext);

    const jsonArg = (res.status as ReturnType<typeof vi.fn>).mock.results[0]?.value.json.mock
      .calls[0]?.[0] as { error: { details: unknown } };
    expect(jsonArg.error.details).toEqual(details);
  });

  it('returns INTERNAL_ERROR / 500 for unknown errors', () => {
    const unknownError = new Error('Something unexpected');

    errorHandler(unknownError, req, res, mockNext);

    expect(res.status as ReturnType<typeof vi.fn>).toHaveBeenCalledWith(500);
    const jsonArg = (res.status as ReturnType<typeof vi.fn>).mock.results[0]?.value.json.mock
      .calls[0]?.[0] as { error: { code: string } };
    expect(jsonArg.error.code).toBe('INTERNAL_ERROR');
  });

  it('always includes requestId in the response', () => {
    errorHandler(new NotFoundError(), req, res, mockNext);

    const jsonArg = (res.status as ReturnType<typeof vi.fn>).mock.results[0]?.value.json.mock
      .calls[0]?.[0] as { error: { requestId: string } };
    expect(jsonArg.error.requestId).toBe('test-request-id');
  });
});
