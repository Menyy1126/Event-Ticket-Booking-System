import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RegisterPage from './RegisterPage';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../app/providers';

vi.mock('../lib/api-client', () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() },
}));
vi.mock('../app/providers', () => ({ useAuth: vi.fn() }));

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      isAuthenticated: false,
      isAdmin: false,
      isLoading: false,
      setUser: vi.fn(),
    });
  });

  it('registers the entered account and confirms email verification is not required', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        id: 'u1',
        name: 'Person',
        email: 'person@example.test',
        role: 'user',
        createdAt: '2027-01-01T00:00:00.000Z',
      },
    });
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Person' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'person@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Account created. Log in to continue.')).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith('/auth/register', {
      name: 'Person',
      email: 'person@example.test',
      password: 'secret-password',
    });
  });
});
