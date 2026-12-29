import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const runtimeLocale = () => new Intl.DateTimeFormat().resolvedOptions().locale;

/**
 * The given locale, or the runtime one. The server cannot know the visitor's locale, so the
 * fallback hydrates as `en-US` and switches right after, instead of causing a mismatch.
 * The same as in `@gabiliz/forge-react`, which does not export it.
 */
export function useLocale(locale: string | undefined): string {
  const fallback = useSyncExternalStore(subscribe, runtimeLocale, () => 'en-US');
  return locale ?? fallback;
}
