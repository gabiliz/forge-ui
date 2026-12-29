import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const runtimeLocale = () => new Intl.DateTimeFormat().resolvedOptions().locale;

/** False on the server and during hydration, true afterwards (and right away in client-only renders). */
export const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

const onVisibilityChange = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
};

/** True while the page is not visible, for example in a background tab. */
export const useDocumentHidden = () =>
  useSyncExternalStore(
    onVisibilityChange,
    () => document.hidden,
    () => false,
  );

/**
 * The given locale, or the runtime one. The server cannot know the visitor's locale, so the
 * fallback hydrates as `en-US` and switches right after, instead of causing a mismatch.
 */
export function useLocale(locale: string | undefined): string {
  const fallback = useSyncExternalStore(subscribe, runtimeLocale, () => 'en-US');
  return locale ?? fallback;
}
