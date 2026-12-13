import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { config } from '../../config/env';
import { AuthenticationError, InvalidCredentialsError } from '../../shared/errors/index';
import * as authRepository from './auth.repository';
import type { LoginInput, RegisterInput } from './auth.schemas';
import type { UserProfile } from './auth.types';

export async function register(input: RegisterInput): Promise<UserProfile> {
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
  return authRepository.createUser({
    name: input.name,
    email: input.email,
    passwordHash,
  });
}

export async function login(input: LoginInput): Promise<{ user: UserProfile; token: string }> {
  const user = await authRepository.findByEmail(input.email);
  if (!user || !(await argon2.verify(user.passwordHash, input.password))) {
    throw new InvalidCredentialsError();
  }

  const token = jwt.sign({ role: user.role }, config.jwtSecret, {
    algorithm: 'HS256',
    subject: user.id,
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    },
    token,
  };
}

export async function getCurrentUser(userId: string): Promise<UserProfile> {
  const user = await authRepository.findById(userId);
  if (!user) throw new AuthenticationError();
  return user;
}
