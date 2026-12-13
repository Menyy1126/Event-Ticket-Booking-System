/**
 * Central error-handler middleware.
 *
 * The ONLY place that maps domain errors to HTTP responses.
 * (AGENTS.md §9.2; API.md §10)
 *
 * Must be registered as the LAST middleware in app.ts.
 */

import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../shared/errors/index';
import { logger } from '../infrastructure/logging/logger';

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  // next is required by Express error-handler signature even if unused
  _next: NextFunction,
): void {
  const requestId = (res.locals['requestId'] as string | undefined) ?? 'unknown';

  if (error instanceof AppError) {
    logger.warn('Domain error', {
      requestId,
      method: req.method,
      route: req.path,
      errorCode: error.code,
      status: error.statusCode,
    });

    res.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
        requestId,
      },
    });
    return;
  }

  // Unexpected error — log full details but do not expose internals
  logger.error('Unexpected error', {
    requestId,
    method: req.method,
    route: req.path,
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  });

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred. Please try again later.',
      requestId,
      // Only include stack in non-production environments
      ...(process.env['NODE_ENV'] !== 'production' && error instanceof Error
        ? { stack: error.stack }
        : {}),
    },
  });
}
