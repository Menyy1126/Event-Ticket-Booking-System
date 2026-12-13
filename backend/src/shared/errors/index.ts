/**
 * Domain error class hierarchy.
 *
 * Each class maps to one stable application error code from API.md §10.2.
 * Services throw these typed errors; controllers do not catch them —
 * they propagate to the central error-handler middleware. (AGENTS.md §9.1)
 */

export interface ValidationErrorDetail {
  field: string;
  message: string;
}

/** Base class for all application errors. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string,
    public readonly details?: ValidationErrorDetail[],
  ) {
    super(message);
    this.name = this.constructor.name;
    // Maintain proper stack trace in V8
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

/** 400 — Request validation failed */
export class ValidationError extends AppError {
  constructor(message: string, details?: ValidationErrorDetail[]) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

/** 401 — No token, invalid token, or expired token */
export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required.') {
    super(message, 401, 'AUTHENTICATION_REQUIRED');
  }
}

/** 401 — Wrong email or password (login only) */
export class InvalidCredentialsError extends AppError {
  constructor(message = 'Invalid email or password.') {
    super(message, 401, 'INVALID_CREDENTIALS');
  }
}

/** 403 — Authenticated but insufficient role */
export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action.') {
    super(message, 403, 'FORBIDDEN');
  }
}

/** 403 — Booking belongs to a different user */
export class BookingOwnerError extends AppError {
  constructor(message = 'You can only cancel your own bookings.') {
    super(message, 403, 'BOOKING_OWNER_REQUIRED');
  }
}

/** 404 — Event or booking not found */
export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found.`, 404, 'RESOURCE_NOT_FOUND');
  }
}

/** 409 — Email already registered */
export class DuplicateEmailError extends AppError {
  constructor(message = 'An account with this email already exists.') {
    super(message, 409, 'DUPLICATE_EMAIL');
  }
}

/** 409 — Event code already in use */
export class DuplicateEventCodeError extends AppError {
  constructor(message = 'An event with this code already exists.') {
    super(message, 409, 'DUPLICATE_EVENT_CODE');
  }
}

/** 409 — Requested ticket count exceeds available seats */
export class InsufficientSeatsError extends AppError {
  constructor(message = 'Not enough seats available for this booking.') {
    super(message, 409, 'INSUFFICIENT_SEATS');
  }
}

/** 409 — Event start time has passed */
export class EventAlreadyStartedError extends AppError {
  constructor(message = 'This event has already started and cannot be booked.') {
    super(message, 409, 'EVENT_ALREADY_STARTED');
  }
}

/** 409 — Booking is already cancelled */
export class BookingAlreadyCancelledError extends AppError {
  constructor(message = 'This booking has already been cancelled.') {
    super(message, 409, 'BOOKING_ALREADY_CANCELLED');
  }
}

/** 409 — Generic conflict (e.g. deleting event with confirmed bookings) */
export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT');
  }
}

/** 500 — Database operation failed; details are deliberately omitted. */
export class DatabaseError extends AppError {
  constructor() {
    super('A database operation failed. Please try again later.', 500, 'DATABASE_ERROR');
  }
}
