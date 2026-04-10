import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-sm sm:p-10">
      <h1 className="text-xl font-semibold tracking-tight text-ink">Page not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        The page you are looking for does not exist.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex text-sm font-medium text-accent underline-offset-4 hover:text-accent-hover hover:underline focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Go home
      </Link>
    </div>
  );
}
