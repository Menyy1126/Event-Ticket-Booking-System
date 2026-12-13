import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ErrorMessage } from '../components/feedback/PageState';
import { apiClient } from '../lib/api-client';
import { getErrorMessage } from '../lib/errors';

export default function RegisterPage(): JSX.Element {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);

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
      <section
        className="mx-auto max-w-lg rounded-lg border border-success-100 bg-success-100 p-8 text-center"
        role="status"
      >
        <h1 className="text-heading-lg text-success-700">Account created</h1>
        <p className="mt-3 text-body text-ink-700">Account created. Log in to continue.</p>
        <Link
          className="mt-5 inline-flex min-h-11 items-center rounded-md bg-primary-700 px-5 text-label text-white"
          to="/login"
        >
          Go to log in
        </Link>
      </section>
    );

  return (
    <section className="mx-auto max-w-lg rounded-lg border border-ink-100 bg-surface p-6 shadow-sm tablet:p-8">
      <p className="text-label text-primary-700">Join Evently</p>
      <h1 className="mt-2 text-heading-xl text-ink-950">Create account</h1>
      <form className="mt-6 space-y-5" onSubmit={(event) => void submit(event)}>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <label className="block text-label text-ink-700" htmlFor="register-name">
          Name
          <input
            id="register-name"
            autoComplete="name"
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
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
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
            type="email"
            required
            maxLength={320}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="block text-label text-ink-700" htmlFor="register-password">
          Password
          <input
            id="register-password"
            aria-label="Password"
            autoComplete="new-password"
            className="mt-2 min-h-11 w-full rounded-md border border-ink-300 px-3 text-body font-normal"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <span className="mt-1 block text-caption text-ink-500">Use at least 8 characters.</span>
        </label>
        <button
          className="min-h-11 w-full rounded-md bg-primary-700 px-5 text-label text-white hover:bg-primary-600 disabled:cursor-wait disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-5 text-body-sm text-ink-700">
        Already registered?{' '}
        <Link className="text-primary-700 underline" to="/login">
          Log in
        </Link>
      </p>
    </section>
  );
}
