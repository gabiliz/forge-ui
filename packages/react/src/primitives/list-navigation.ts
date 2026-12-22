'use client';

import { useEffect, useRef } from 'react';

/** The next enabled index from `from` (included) in steps of `step`, wrapping around. -1 if none. */
export function nextEnabled(
  length: number,
  from: number,
  step: 1 | -1,
  isDisabled: (index: number) => boolean = () => false,
) {
  for (let i = 0; i < length; i++) {
    const index = (((from + i * step) % length) + length) % length;
    if (!isDisabled(index)) return index;
  }
  return -1;
}

/** True for a key that types one character, without a shortcut modifier. */
export const isPrintable = (event: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}) => event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;

/**
 * Type-to-select, as in native lists: typing quickly searches for the whole text, and repeating one
 * letter cycles through the labels that start with it.
 */
export function useTypeahead() {
  const typed = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    isTyping: () => typed.current !== '',
    /** Index of the match, or -1. `current` is the active index. */
    search(key: string, labels: string[], current: number) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        typed.current = '';
      }, 500);
      typed.current += key.toLowerCase();
      const repeated = [...typed.current].every((char) => char === typed.current[0]);
      const text = repeated ? key.toLowerCase() : typed.current;
      // One letter looks for the next match. A longer text can keep the current one.
      const start = repeated ? current + 1 : Math.max(current, 0);
      for (let i = 0; i < labels.length; i++) {
        const index = (start + i) % labels.length;
        if (labels[index]?.trim().toLowerCase().startsWith(text)) return index;
      }
      return -1;
    },
  };
}

export const isRtl = (element: Element) => getComputedStyle(element).direction === 'rtl';
