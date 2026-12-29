import { Alert } from '@gabiliz/forge-react/alert';
import { Button } from '@gabiliz/forge-react/button';
import { Link } from 'react-router';
import { RequestError } from '../api.ts';

export function Loading() {
  return <p role="status">Loading…</p>;
}

export function ErrorMessage({ error }: { error: Error }) {
  return (
    <Alert tone="danger" announce="assertive">
      <p>{error.message}</p>
      {error instanceof RequestError && error.status === 401 && (
        <p>
          <a href="/api/auth/github">Sign in with GitHub</a>. Unsaved edits are kept in this
          browser.
        </p>
      )}
      {error instanceof RequestError && error.details.length > 0 && (
        <ul>
          {error.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </Alert>
  );
}

export function NotFound() {
  return (
    <>
      <title>Not found · Token Studio</title>
      <h1>Page not found</h1>
      <p>
        <Link to="/">Go to your token sets</Link>
      </p>
    </>
  );
}

export function RouteError() {
  return (
    <main className="page">
      <h1>Something went wrong</h1>
      <p>Unsaved edits are kept in this browser.</p>
      <Button onClick={() => window.location.reload()}>Reload</Button>
    </main>
  );
}
