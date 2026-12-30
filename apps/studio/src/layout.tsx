import { Button } from '@gabiliz/forge-react/button';
import { type ThemePreference, useTheme } from '@gabiliz/forge-react/theme';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Outlet, ScrollRestoration, useSearchParams } from 'react-router';
import { api, queries } from './api.ts';
import { ErrorMessage, Loading } from './pages/messages.tsx';
import { Select } from './select.tsx';
import { useFocusOnNavigation } from './use-focus-on-navigation.ts';

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'high-contrast', label: 'High contrast' },
];

export function Layout() {
  const me = useQuery(queries.me);
  const { theme, setTheme } = useTheme();
  useFocusOnNavigation('content');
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
      <footer className="footer">
        <a href="https://www.gabiliz.dev">Made by gabiliz.dev</a>
        <a href="https://forge.gabiliz.dev">Forge UI docs</a>
        <a href="https://github.com/gabiliz/forge-ui">GitHub</a>
      </footer>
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
      <span className="user">{name}</span>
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
      <h1>
        Token Studio
        <span aria-hidden="true" className="dot">
          .
        </span>
      </h1>
      <p className="lead">
        Choose how Forge UI looks in your project, check the contrast and copy the result into it.
      </p>
      {params.get('error') === 'login' && (
        <ErrorMessage error={new Error('Sign-in did not finish. Try again.')} />
      )}
      <div className="row">
        <a href="/api/auth/github" className="pill" data-solid>
          Sign in with GitHub
        </a>
        <a href="https://forge.gabiliz.dev" className="pill">
          Forge UI docs
        </a>
      </div>
    </div>
  );
}
