/**
 * Request context middleware.
 *
 * Generates a unique requestId for every incoming request and
 * attaches it to res.locals so it can be included in logs and
 * error responses. (ARCHITECTURE.md §4.2; API.md §10.1)
 */

import { randomUUID } from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { logger } from '../logging/logger';

export function requestContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  const requestId = randomUUID();
  const start = Date.now();

  res.locals['requestId'] = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    logger.info('Request completed', {
      requestId,
      method: req.method,
      route: req.path,
      status: res.statusCode,
      durationMs: Date.now() - start,
    });
  });

  next();
}
