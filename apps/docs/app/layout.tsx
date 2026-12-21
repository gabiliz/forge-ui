import '@gabiliz/forge-react/styles.css';
import './globals.css';
import { getThemeScript, ThemeProvider } from '@gabiliz/forge-react/theme';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Nav } from '../components/nav';
import { ThemeSelect } from '../components/theme-select';

export const metadata: Metadata = {
  title: 'Forge UI',
  description: 'Accessible, themeable React components with typed design tokens.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The inline script sets data-theme before hydration, hence suppressHydrationWarning.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static script from our own package. */}
        <script dangerouslySetInnerHTML={{ __html: getThemeScript() }} />
      </head>
      <body>
        <ThemeProvider>
          <a href="#content" className="skip-link">
            Skip to content
          </a>
          <header className="header">
            <Link href="/" className="brand">
              Forge UI
            </Link>
            <ThemeSelect />
          </header>
          <div className="layout">
            <Nav />
            <main id="content" tabIndex={-1}>
              {children}
            </main>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
