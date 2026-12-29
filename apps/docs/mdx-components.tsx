import type { MDXComponents } from 'mdx/types';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { Example } from './components/example';
import { PropsTable } from './components/props-table';

const slug = (children: ReactNode) =>
  String(children)
    .toLowerCase()
    .replace(/[^\w]+/g, '-')
    .replace(/^-|-$/g, '');

const components: MDXComponents = {
  h2: ({ children }: ComponentProps<'h2'>) => <h2 id={slug(children)}>{children}</h2>,
  a: ({ href = '', children }: ComponentProps<'a'>) =>
    href.startsWith('/') ? <Link href={href}>{children}</Link> : <a href={href}>{children}</a>,
  // Wide tables scroll on their own; tabIndex makes that possible from the keyboard.
  // The name comes from the heading above the table (scripts/remark-page-info.mjs).
  table: ({
    'data-label': label,
    ...props
  }: ComponentProps<'table'> & { 'data-label'?: string }) => (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable regions must be focusable (WCAG 2.1.1).
    <section className="table-scroll" aria-label={label} tabIndex={0}>
      <table {...props} />
    </section>
  ),
  Example,
  PropsTable,
};

export const useMDXComponents = (): MDXComponents => components;
