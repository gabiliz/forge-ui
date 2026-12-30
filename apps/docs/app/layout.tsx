import '@gabiliz/forge-react/styles.css';
import '@gabiliz/forge-charts/styles.css';
import './globals.css';
import { getThemeScript, ThemeProvider } from '@gabiliz/forge-react/theme';
import type { Metadata } from 'next';
import { Bricolage_Grotesque, DM_Mono } from 'next/font/google';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Nav } from '../components/nav';
import { ThemeSelect } from '../components/theme-select';

// Downloaded at build time and served from this site.
const display = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['700', '800'],
  variable: '--font-display',
});
const label = DM_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-label' });

export const metadata: Metadata = {
  // Each page gets its title from its first heading (scripts/remark-page-info.mjs).
  title: { default: 'Forge UI', template: '%s · Forge UI' },
  description: 'Accessible, themeable React components with typed design tokens.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The inline script sets data-theme before hydration, hence suppressHydrationWarning.
    <html lang="en" className={`${display.variable} ${label.variable}`} suppressHydrationWarning>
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
          <footer className="footer">
            <a href="https://www.gabiliz.dev">Made by gabiliz.dev</a>
            <a href="https://github.com/gabiliz/forge-ui">GitHub</a>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
