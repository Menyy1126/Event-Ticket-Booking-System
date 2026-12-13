/**
 * Shared type definitions used across modules.
 */

/** Standard paginated response metadata (API.md §11.3) */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Standard success response envelope (API.md §8.1) */
export interface SuccessResponse<T> {
  data: T;
  meta?: PaginationMeta;
}

/** Pagination query parameters */
export interface PaginationQuery {
  page: number;
  limit: number;
}

/** Authenticated request context — attached by authenticate middleware */
export interface AuthenticatedUser {
  userId: string;
  role: 'user' | 'admin';
}

// Augment Express Request to carry the authenticated user
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
    interface Locals {
      requestId: string;
    }
  }
}
