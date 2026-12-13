/** Verifies the documented HTTP-only JWT cookie and attaches its principal. */

import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config/env';
import { AuthenticationError } from '../shared/errors/index';
import type { AuthenticatedUser } from '../shared/types/index';

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const token = (req.cookies as Record<string, string | undefined> | undefined)?.['token'];
  if (!token) {
    next(new AuthenticationError());
    return;
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    if (typeof payload === 'string') throw new Error('Invalid token claims.');
    const userId = z.string().uuid().safeParse(payload.sub);
    const role = payload.role;
    if (
      !userId.success ||
      (role !== 'user' && role !== 'admin') ||
      typeof payload.iat !== 'number' ||
      typeof payload.exp !== 'number'
    ) {
      throw new Error('Invalid token claims.');
    }

    const user: AuthenticatedUser = { userId: userId.data, role };
    req.user = user;
    next();
  } catch {
    next(new AuthenticationError('Invalid or expired token.'));
  }
}
