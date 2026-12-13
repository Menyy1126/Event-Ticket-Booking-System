/**
 * API client — the ONLY place that calls fetch.
 *
 * All HTTP requests go through this module.
 * No component or feature module calls fetch directly. (AGENTS.md §5.6)
 *
 * - Reads base URL from VITE_API_BASE_URL env var.
 * - Sends cookies with every request (credentials: 'include') for JWT cookie transport.
 * - Parses { data, meta } from success responses.
 * - Parses { error: { code, message, details, requestId } } from error responses
 *   and throws a typed ApiError. (API.md §8.1 / §10.1)
 */

/// <reference types="vite/client" />

/** Per-field validation error detail (API.md §10.1) */
export interface ApiErrorDetail {
  field: string;
  message: string;
}

/** Typed API error thrown by the client on non-2xx responses */
export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number,
    public readonly details?: ApiErrorDetail[],
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Pagination metadata returned by list endpoints (API.md §11.3) */
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Successful API response */
export interface ApiResponse<T> {
  data: T;
  meta?: PaginationMeta;
}

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
const API_PREFIX = `${BASE_URL}/api`;

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<ApiResponse<T> | undefined> {
  const url = `${API_PREFIX}${path}`;

  const response = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    // Send cookies for JWT cookie transport (AGENTS.md §10.4)
    credentials: 'include',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (response.status === 204) return undefined;

  // Parse the response body
  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new ApiError('INTERNAL_ERROR', 'Server returned an invalid response.', response.status);
  }

  if (!response.ok) {
    // Parse the error envelope (API.md §10.1)
    const errorEnvelope = isRecord(parsed) && isRecord(parsed.error) ? parsed.error : {};
    const details = Array.isArray(errorEnvelope['details'])
      ? errorEnvelope['details'].flatMap((detail) => {
          if (!isRecord(detail)) return [];
          if (typeof detail['field'] !== 'string' || typeof detail['message'] !== 'string') {
            return [];
          }
          return [{ field: detail['field'], message: detail['message'] }];
        })
      : undefined;
    throw new ApiError(
      typeof errorEnvelope['code'] === 'string' ? errorEnvelope['code'] : 'INTERNAL_ERROR',
      typeof errorEnvelope['message'] === 'string'
        ? errorEnvelope['message']
        : 'An unexpected error occurred.',
      response.status,
      details,
      typeof errorEnvelope['requestId'] === 'string' ? errorEnvelope['requestId'] : undefined,
    );
  }

  return parsed as ApiResponse<T>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const apiClient = {
  get: <T>(path: string): Promise<ApiResponse<T> | undefined> => request<T>('GET', path),
  post: <T>(path: string, body?: unknown): Promise<ApiResponse<T> | undefined> =>
    request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown): Promise<ApiResponse<T> | undefined> =>
    request<T>('PUT', path, body),
  del: <T>(path: string): Promise<ApiResponse<T> | undefined> => request<T>('DELETE', path),
};
