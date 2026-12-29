import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/**
 * A browser moves focus and announces the page on each load. A route change does neither, so this
 * focuses the new page's heading. Only the path counts: search params change what a page shows, not
 * which page it is.
 */
export function useFocusOnNavigation(mainId: string) {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    // The first load, which the browser handles.
    if (previous.current === pathname) return;
    previous.current = pathname;
    const main = document.getElementById(mainId);
    if (!main) return;

    const focusHeading = () => {
      const heading = main.querySelector('h1');
      if (!heading) return false;
      heading.tabIndex = -1;
      // ScrollRestoration decides where the page is.
      heading.focus({ preventScroll: true });
      return true;
    };
    if (focusHeading()) return;

    // Still loading. Hold the focus on the content, and move on unless the person already has.
    main.focus({ preventScroll: true });
    const observer = new MutationObserver(() => {
      if (document.activeElement !== main) observer.disconnect();
      else if (focusHeading()) observer.disconnect();
    });
    observer.observe(main, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [mainId, pathname]);
}
