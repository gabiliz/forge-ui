import '@fontsource-variable/bricolage-grotesque/wght.css';
import '@fontsource/dm-mono/latin-400.css';
import '@fontsource/dm-mono/latin-500.css';
import '@gabiliz/forge-react/styles.css';
import './fonts.css';
import './studio.css';
import './editor/editor.css';
import { ThemeProvider } from '@gabiliz/forge-react/theme';
import { ToastProvider } from '@gabiliz/forge-react/toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { RequestError } from './api.ts';
import { Layout } from './layout.tsx';
import { EditorPage } from './pages/editor.tsx';
import { HistoryPage } from './pages/history.tsx';
import { NotFound, RouteError } from './pages/messages.tsx';
import { SetsPage } from './pages/sets.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // The server's answer to a bad request does not change, so only retry when it had a problem.
      retry: (count, error) =>
        count < 2 && !(error instanceof RequestError && error.status >= 400 && error.status < 500),
    },
  },
});

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <SetsPage /> },
      { path: 'sets/:id', element: <EditorPage /> },
      { path: 'sets/:id/history', element: <HistoryPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
);
