/**
 * Authentication context types and hooks.
 *
 * Provides the authenticated user state consumed by the application.
 * The actual AuthContext and Provider are in src/app/providers.tsx.
 */

/** User role values matching the database schema (DATABASE.md §3.1) */
export type UserRole = 'user' | 'admin';

/** Authenticated user state available throughout the app */
export interface AuthUser {
  id: string;
  name?: string;
  email: string;
  role: UserRole;
}

/** Authentication context value shape */
export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  setUser: (user: AuthUser | null) => void;
}
