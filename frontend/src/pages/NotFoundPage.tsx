/**
 * Not Found Page.
 * Route: /not-found and catch-all — ARCHITECTURE.md §3.2
 */
import { Link } from 'react-router-dom';

export default function NotFoundPage(): JSX.Element {
  return (
    <section className="flex min-h-[50vh] flex-col items-center justify-center p-8 text-center">
      <h1 className="text-heading-xl font-bold text-ink-950">Page not found</h1>
      <p className="mt-4 text-body text-ink-700">The page you are looking for does not exist.</p>
      <Link
        to="/events"
        className="mt-8 inline-block rounded-md bg-primary-700 px-6 py-3 text-label text-white hover:bg-primary-600"
      >
        Browse events
      </Link>
    </section>
  );
}
