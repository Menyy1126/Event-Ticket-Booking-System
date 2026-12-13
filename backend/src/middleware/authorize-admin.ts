/**
 * Admin authorization middleware.
 *
 * Must be used AFTER authenticate middleware.
 * Rejects requests from authenticated non-admin users. (AGENTS.md §13.1)
 */

import type { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '../shared/errors/index';

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'admin') {
    next(new ForbiddenError('Administrator access required.'));
    return;
  }
  next();
}
