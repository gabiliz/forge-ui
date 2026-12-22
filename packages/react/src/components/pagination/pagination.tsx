'use client';

import { useControllableState } from '@gabiliz/forge-hooks';
import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { getPageItems } from './page-range.js';
import styles from './pagination.module.css';

export interface PaginationLabels {
  /** Name of the navigation landmark. */
  navigation?: string;
  previous?: string;
  next?: string;
  page?: (page: number) => string;
}

export interface PaginationProps extends Omit<HTMLAttributes<HTMLElement>, 'onChange'> {
  /** Total number of pages. */
  count: number;
  /** Current page, starting at 1. */
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  /** Renders links instead of buttons. The URL then sets `page`, and `onPageChange` is not called. */
  getHref?: (page: number) => string;
  /** Pages shown on each side of the current one. */
  siblings?: number;
  /** Replaces the English text that screen readers announce. */
  labels?: PaginationLabels;
  ref?: Ref<HTMLElement>;
}

/**
 * A navigation landmark with a list of pages, where `aria-current="page"` marks the current one.
 * There is no APG pattern for pagination; this follows the APG advice for landmarks
 * (https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/navigation.html).
 */
export function Pagination({
  count,
  page: pageProp,
  defaultPage = 1,
  onPageChange,
  getHref,
  siblings = 1,
  labels,
  className,
  ...props
}: PaginationProps) {
  const [page, setPage] = useControllableState({
    value: pageProp,
    defaultValue: defaultPage,
    onChange: onPageChange,
    name: 'Pagination',
  });

  const control = (target: number, label: string, content: ReactNode) => {
    const disabled = target < 1 || target > count;
    const shared = {
      'aria-label': label,
      'aria-current': target === page ? ('page' as const) : undefined,
      // Not `disabled`: reaching the last page with "Next" would drop the focus.
      'aria-disabled': disabled || undefined,
      className: styles.control,
    };
    if (getHref) {
      return disabled ? (
        // A disabled link has no href, and an anchor without href needs the role.
        <a {...shared} role="link">
          {content}
        </a>
      ) : (
        <a {...shared} href={getHref(target)}>
          {content}
        </a>
      );
    }
    return (
      <button {...shared} type="button" onClick={() => !disabled && setPage(target)}>
        {content}
      </button>
    );
  };

  const chevron = (d: string) => (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );

  return (
    <nav
      aria-label={labels?.navigation ?? 'Pagination'}
      {...props}
      className={className ? `${styles.pagination} ${className}` : styles.pagination}
    >
      <ul className={styles.list}>
        <li>{control(page - 1, labels?.previous ?? 'Previous page', chevron('M10 4L6 8l4 4'))}</li>
        {getPageItems(page, count, siblings).map((item) => (
          <li key={item}>
            {typeof item === 'number' ? (
              control(item, labels?.page?.(item) ?? `Page ${item}`, item)
            ) : (
              <span aria-hidden="true" className={styles.gap}>
                …
              </span>
            )}
          </li>
        ))}
        <li>{control(page + 1, labels?.next ?? 'Next page', chevron('M6 4l4 4-4 4'))}</li>
      </ul>
    </nav>
  );
}
