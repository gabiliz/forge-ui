import { fileURLToPath } from 'node:url';
import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Fully static: any host works. DOCS_BASE_PATH is for hosts that serve from a subpath (GitHub Pages).
  output: 'export',
  // Writes theming/index.html instead of theming.html next to a theming/ folder, which some hosts mix up.
  trailingSlash: true,
  basePath: process.env.DOCS_BASE_PATH ?? '',
  pageExtensions: ['tsx', 'mdx'],
};

// Plugins are referenced by name because Turbopack needs serializable options.
const withMDX = createMDX({
  options: {
    // An absolute path, because the loader resolves names from the folder of each page.
    remarkPlugins: [
      'remark-gfm',
      fileURLToPath(new URL('./scripts/remark-page-info.mjs', import.meta.url)),
    ],
    rehypePlugins: [
      [
        '@shikijs/rehype',
        {
          themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
          defaultColor: false,
        },
      ],
    ],
  },
});

export default withMDX(nextConfig);
