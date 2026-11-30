import { useRouteError, isRouteErrorResponse, Link } from 'react-router-dom';

export function NotFoundPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} — ${error.statusText}`
    : error instanceof Error
    ? error.message
    : 'An unexpected error occurred';

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-bg-base text-text-primary font-sans p-8 text-center">
      <div className="text-[48px] mb-2">⚠️</div>
      <h1 className="text-2xl font-bold m-0">Something went wrong</h1>
      <p className="text-text-secondary max-w-100">{message}</p>
      <Link className="py-2.5 px-5 bg-primary text-white rounded-md no-underline text-sm font-semibold mt-2"
        to="/dashboard"
      >
        Back to Dashboard
      </Link>
    </div>
  );
}
