import type { NextFunction, Request, Response } from 'express';
import { config } from '../../config/env';
import { AuthenticationError } from '../../shared/errors/index';
import * as authService from './auth.service';
import type { LoginInput, RegisterInput } from './auth.schemas';

const TOKEN_COOKIE = 'token';
const TOKEN_COOKIE_PATH = '/api';

function cookieOptions(): {
  httpOnly: true;
  secure: boolean;
  sameSite: 'strict';
  path: string;
} {
  return {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'strict',
    path: TOKEN_COOKIE_PATH,
  };
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await authService.register(req.body as RegisterInput);
    res.status(201).json({
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user, token } = await authService.login(req.body as LoginInput);
    res.cookie(TOKEN_COOKIE, token, {
      ...cookieOptions(),
      maxAge: durationToMilliseconds(config.jwtExpiresIn),
    });
    res.status(200).json({
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getCurrentUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const userId = req.user?.userId;
  if (!userId) {
    next(new AuthenticationError());
    return;
  }
  try {
    const user = await authService.getCurrentUser(userId);
    res.status(200).json({ data: { id: user.id, email: user.email, role: user.role } });
  } catch (error) {
    next(error);
  }
}

export function logout(_req: Request, res: Response): void {
  res.clearCookie(TOKEN_COOKIE, cookieOptions());
  res.status(204).end();
}

function durationToMilliseconds(duration: string): number {
  const match = /^(\d+)(s|m|h|d|w)$/.exec(duration);
  if (!match || !match[1] || !match[2]) {
    throw new Error('JWT_EXPIRES_IN must use an integer duration such as 7d.');
  }
  const amount = Number(match[1]);
  const unit = match[2];
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('JWT_EXPIRES_IN must use a positive integer duration.');
  }
  const millisecondsByUnit: Record<string, number> = {
    s: 1_000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
    w: 604_800_000,
  };
  return amount * (millisecondsByUnit[unit] ?? 0);
}
