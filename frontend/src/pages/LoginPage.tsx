import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ErrorMessage } from '../components/feedback/PageState';
import { useAuth } from '../app/providers';
import { apiClient } from '../lib/api-client';
import { getErrorMessage } from '../lib/errors';
import type { AuthUser } from '../lib/auth';
import Icon from '../components/ui/Icon';

export default function LoginPage(): JSX.Element {
  const { setUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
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
    <section className="page-wrap">
      <div className="mx-auto grid min-h-[560px] max-w-5xl overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-md desktop:grid-cols-2">
        <div className="relative hidden overflow-hidden bg-ink-950 desktop:block">
          <img
            src="/event-art/concert.svg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute bottom-10 left-10 right-10 text-white">
            <span className="status-badge bg-white/15 text-white">Your next live moment</span>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight">
              Make memories
              <br />
              that sound like you.
            </h2>
            <p className="mt-3 max-w-sm text-body text-white/80">
              The best nights start with one ticket.
            </p>
          </div>
        </div>
        <div className="flex flex-col justify-center p-6 tablet:p-10 desktop:p-12">
          <p className="eyebrow">Welcome back</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-950">Log in</h1>
          <p className="mt-2 text-body text-ink-500">
            Sign in to book tickets and manage your bookings.
          </p>
          <form className="mt-7 space-y-5" onSubmit={(event) => void submit(event)}>
            {error && <ErrorMessage>{error}</ErrorMessage>}
            <label className="block text-label text-ink-700" htmlFor="login-email">
              Email
              <input
                id="login-email"
                autoComplete="email"
                className="field-control mt-2"
                type="email"
                required
                maxLength={320}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="block text-label text-ink-700" htmlFor="login-password">
              Password
              <span className="relative mt-2 block">
                <input
                  id="login-password"
                  autoComplete="current-password"
                  className="field-control pr-16"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  className="absolute inset-y-0 right-2 text-body-sm font-semibold text-ink-500 hover:text-primary-700"
                  type="button"
                  aria-label={showPassword ? 'Conceal' : 'Reveal'}
                  onClick={() => setShowPassword((show) => !show)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </span>
            </label>
            <button className="button-primary w-full" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Signing in…' : 'Log in'}
              <Icon name="arrow" size={17} />
            </button>
          </form>
          <p className="mt-5 text-body-sm text-ink-500">
            New here?{' '}
            <Link className="font-bold text-primary-700 hover:underline" to="/register">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
