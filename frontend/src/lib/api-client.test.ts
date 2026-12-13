import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from './api-client';

function response(status: number, body?: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

afterEach(() => vi.unstubAllGlobals());

describe('apiClient', () => {
  it('sends cookies and parses the documented success envelope', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(200, { data: { id: 'event-1' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiClient.get<{ id: string }>('/events')).resolves.toEqual({
      data: { id: 'event-1' },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/events$/),
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );
  });

  it('handles the documented 204 logout response without trying to parse JSON', async () => {
    const noContent = response(204);
    const fetchMock = vi.fn().mockResolvedValue(noContent);
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiClient.post<void>('/auth/logout')).resolves.toBeUndefined();
    expect(noContent.json).not.toHaveBeenCalled();
  });

  it('preserves API error details and request IDs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        response(400, {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request validation failed.',
            details: [{ field: 'name', message: 'Required.' }],
            requestId: 'request-123',
          },
        }),
      ),
    );

    await expect(apiClient.post('/auth/register', {})).rejects.toMatchObject({
      name: 'ApiError',
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      details: [{ field: 'name', message: 'Required.' }],
      requestId: 'request-123',
    });
  });

  it('converts malformed error responses to a safe API error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(502)));

    await expect(apiClient.get('/events')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INTERNAL_ERROR',
      statusCode: 502,
    });
  });
});
