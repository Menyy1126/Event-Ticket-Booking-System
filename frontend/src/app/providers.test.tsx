import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './providers';
import { apiClient } from '../lib/api-client';

vi.mock('../lib/api-client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));

function AuthStatus(): JSX.Element {
  const auth = useAuth();
  return <p>{auth.isLoading ? 'Loading session' : (auth.user?.role ?? 'Signed out')}</p>;
}

describe('AuthProvider', () => {
  beforeEach(() => vi.clearAllMocks());

  it('restores the current user and role from the HTTP-only cookie endpoint', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { id: 'admin-1', email: 'admin@example.test', role: 'admin' },
    });
    render(
      <AuthProvider>
        <AuthStatus />
      </AuthProvider>,
    );
    expect(await screen.findByText('admin')).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith('/auth/me');
  });

  it('settles to signed out when the session request is unauthorized', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('Unauthorized'));
    render(
      <AuthProvider>
        <AuthStatus />
      </AuthProvider>,
    );
    expect(await screen.findByText('Signed out')).toBeInTheDocument();
  });
});
