import { Button } from '@gabiliz/forge-react/button';
import { type ThemePreference, useTheme } from '@gabiliz/forge-react/theme';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Outlet, ScrollRestoration, useSearchParams } from 'react-router';
import { api, queries } from './api.ts';
import { ErrorMessage, Loading } from './pages/messages.tsx';
import { Select } from './select.tsx';

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'high-contrast', label: 'High contrast' },
];

export function Layout() {
  const me = useQuery(queries.me);
  const { theme, setTheme } = useTheme();
  return (
    <>
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <header className="header">
        <Link to="/" className="brand">
          Token Studio
        </Link>
        <div className="row">
          <Select
            label="Theme"
            options={THEMES}
            value={theme}
            onChange={(event) => setTheme(event.target.value as ThemePreference)}
          />
          {me.data && <SignOut name={me.data.name} />}
        </div>
      </header>
      <main id="content" className="page" tabIndex={-1}>
        {me.isPending && <Loading />}
        {me.isError && <ErrorMessage error={me.error} />}
        {me.data === null && <SignIn />}
        {me.data && <Outlet />}
      </main>
      <ScrollRestoration />
    </>
  );
}

function SignOut({ name }: { name: string }) {
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.clear();
      window.location.assign('/');
    },
  });
  return (
    <>
      <span>{name}</span>
      <Button variant="outline" size="sm" onClick={() => logout.mutate()}>
        Sign out
      </Button>
    </>
  );
}

function SignIn() {
  const [params] = useSearchParams();
  return (
    <div className="sign-in">
      <h1>Token Studio</h1>
      <p>Edit the Forge UI design tokens, check their contrast and open a release pull request.</p>
      {params.get('error') === 'login' && (
        <ErrorMessage error={new Error('Sign-in did not finish. Try again.')} />
      )}
      <Button asChild>
        <a href="/api/auth/github">Sign in with GitHub</a>
      </Button>
    </div>
  );
}
