interface PageStateProps {
  title: string;
  message?: string;
  action?: JSX.Element;
}

export function PageState({ title, message, action }: PageStateProps): JSX.Element {
  return (
    <section
      className="rounded-lg border border-ink-100 bg-surface p-8 text-center"
      aria-live="polite"
    >
      <h2 className="text-heading-md text-ink-950">{title}</h2>
      {message && <p className="mx-auto mt-2 max-w-prose text-body text-ink-700">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}

export function ErrorMessage({ children }: { children: string }): JSX.Element {
  return (
    <p className="rounded-md bg-error-100 px-4 py-3 text-body-sm text-error-700" role="alert">
      {children}
    </p>
  );
}
