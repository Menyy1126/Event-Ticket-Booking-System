import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ErrorMessage } from '../components/feedback/PageState';
import { apiClient } from '../lib/api-client';
import { getErrorMessage } from '../lib/errors';
import Icon from '../components/ui/Icon';

export default function RegisterPage(): JSX.Element {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(formEvent: FormEvent<HTMLFormElement>): Promise<void> {
    formEvent.preventDefault();
    setIsSubmitting(true);
    setError('');
    try {
      await apiClient.post('/auth/register', {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      setIsRegistered(true);
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          'Account creation failed. Check your connection and try again.',
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isRegistered)
    return (
      <section className="page-wrap">
        <div
          className="mx-auto max-w-lg rounded-2xl border border-success-100 bg-success-100 p-8 text-center"
          role="status"
        >
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white text-success-700">
            <Icon name="check" size={28} />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-success-700">Account created</h1>
          <p className="mt-2 text-body text-ink-700">Account created. Log in to continue.</p>
          <Link className="button-primary mt-5" to="/login">
            Go to log in <Icon name="arrow" size={17} />
          </Link>
        </div>
      </section>
    );

  return (
    <section className="page-wrap">
      <div className="mx-auto grid min-h-[560px] max-w-5xl overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-md desktop:grid-cols-2">
        <div className="relative hidden overflow-hidden bg-ink-950 desktop:block">
          <img
            src="/event-art/theatre.svg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute bottom-10 left-10 right-10 text-white">
            <span className="status-badge bg-white/15 text-white">Be there for it</span>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight">
              More than a plan.
              <br />A moment you keep.
            </h2>
            <p className="mt-3 max-w-sm text-body text-white/80">
              Make your first booking and let the good times begin.
            </p>
          </div>
        </div>
        <div className="flex flex-col justify-center p-6 tablet:p-10 desktop:p-12">
          <p className="eyebrow">Join Tixora</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-950">
            Create your account
          </h1>
          <p className="mt-2 text-body text-ink-500">A few details, then you’re on your way.</p>
          <form className="mt-7 space-y-5" onSubmit={(event) => void submit(event)}>
            {error && <ErrorMessage>{error}</ErrorMessage>}
            <label className="block text-label text-ink-700" htmlFor="register-name">
              Name
              <input
                id="register-name"
                autoComplete="name"
                className="field-control mt-2"
                type="text"
                required
                maxLength={255}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className="block text-label text-ink-700" htmlFor="register-email">
              Email
              <input
                id="register-email"
                autoComplete="email"
                className="field-control mt-2"
                type="email"
                required
                maxLength={320}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="block text-label text-ink-700" htmlFor="register-password">
              Password
              <span className="relative mt-2 block">
                <input
                  id="register-password"
                  aria-label="Password"
                  autoComplete="new-password"
                  className="field-control pr-16"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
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
              <span className="mt-1 block text-caption text-ink-500">
                Use at least 8 characters.
              </span>
            </label>
            <button className="button-primary w-full" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Creating account…' : 'Create account'}
              <Icon name="arrow" size={17} />
            </button>
          </form>
          <p className="mt-5 text-body-sm text-ink-500">
            Already registered?{' '}
            <Link className="font-bold text-primary-700 hover:underline" to="/login">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
