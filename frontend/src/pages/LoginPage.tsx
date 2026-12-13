import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ErrorMessage } from '../components/feedback/PageState';
import { useAuth } from '../app/providers';
import { apiClient } from '../lib/api-client';
import { getErrorMessage } from '../lib/errors';
import type { AuthUser } from '../lib/auth';

export default function LoginPage(): JSX.Element {
  const { setUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const from = (location.state as { from?: unknown } | null)?.from;
  const destination =
    typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/events';

  async function submit(formEvent: FormEvent<HTMLFormElement>): Promise<void> {
    formEvent.preventDefault();
    setIsSubmitting(true);
    setError('');
    try {
      const response = await apiClient.post<AuthUser>('/auth/login', {
        email: email.trim().toLowerCase(),
        password,
      });
      if (!response?.data) throw new Error('The server returned an invalid login response.');
      setUser(response.data);
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Login failed. Check your connection and try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-lg rounded-lg border border-ink-100 bg-surface p-6 shadow-sm tablet:p-8">
      <p className="text-label text-primary-700">Welcome back</p>
      <h1 className="mt-2 text-heading-xl text-ink-950">Log in</h1>
      <p className="mt-2 text-body text-ink-700">
        Sign in to book tickets and manage your bookings.
      </p>
      <form className="mt-6 space-y-5" onSubmit={(event) => void submit(event)}>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <label className="block text-label text-ink-700" htmlFor="login-email">
          Email
          <input
            id="login-email"
            autoComplete="email"
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
            type="email"
            required
            maxLength={320}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="block text-label text-ink-700" htmlFor="login-password">
          Password
          <input
            id="login-password"
            autoComplete="current-password"
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
            type="password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button
          className="min-h-11 w-full rounded-md bg-primary-700 px-5 text-label text-white hover:bg-primary-600 disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? 'Signing in…' : 'Log in'}
        </button>
      </form>
      <p className="mt-5 text-body-sm text-ink-700">
        New here?{' '}
        <Link className="text-primary-700 underline" to="/register">
          Create an account
        </Link>
      </p>
    </section>
  );
}
