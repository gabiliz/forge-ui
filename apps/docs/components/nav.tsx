'use client';

import { Button } from '@gabiliz/forge-react/button';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const sections = [
  {
    title: 'Guides',
    links: [
      ['/', 'Overview'],
      ['/getting-started', 'Getting started'],
      ['/theming', 'Theming'],
      ['/tokens', 'Tokens'],
      ['/accessibility', 'Accessibility'],
    ],
  },
  {
    title: 'Components',
    links: [
      ['/components/accordion', 'Accordion'],
      ['/components/alert', 'Alert'],
      ['/components/badge', 'Badge'],
      ['/components/button', 'Button'],
      ['/components/calendar', 'Calendar'],
      ['/components/card', 'Card'],
      ['/components/checkbox', 'Checkbox'],
      ['/components/combobox', 'Combobox'],
      ['/components/date-picker', 'DatePicker'],
      ['/components/dialog', 'Dialog'],
      ['/components/dropdown-menu', 'DropdownMenu'],
      ['/components/pagination', 'Pagination'],
      ['/components/popover', 'Popover'],
      ['/components/progress', 'Progress'],
      ['/components/radio-group', 'RadioGroup'],
      ['/components/select', 'Select'],
      ['/components/skeleton', 'Skeleton'],
      ['/components/slider', 'Slider'],
      ['/components/stack', 'Stack'],
      ['/components/switch', 'Switch'],
      ['/components/table', 'Table'],
      ['/components/tabs', 'Tabs'],
      ['/components/text-field', 'TextField'],
      ['/components/textarea', 'Textarea'],
      ['/components/toast', 'Toast'],
      ['/components/tooltip', 'Tooltip'],
    ],
  },
  {
    title: 'Charts',
    links: [
      ['/components/bar-chart', 'BarChart'],
      ['/components/line-chart', 'LineChart'],
      ['/components/sparkline', 'Sparkline'],
    ],
  },
] as const;

export function Nav() {
  // The site is built with trailing slashes; the links above have none.
  const pathname = usePathname().replace(/(.)\/$/, '$1');
  // Only matters on small screens, where the links start collapsed.
  const [open, setOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  // On small screens the open menu covers the page, so it closes on Escape and when a tap or the focus
  // lands outside.
  useEffect(() => {
    if (!open) return;
    const onLeave = (event: Event) => {
      if (!navRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      navRef.current?.querySelector('button')?.focus();
    };
    document.addEventListener('pointerdown', onLeave);
    document.addEventListener('focusin', onLeave);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onLeave);
      document.removeEventListener('focusin', onLeave);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <nav ref={navRef} aria-label="Documentation" className="nav">
      <Button
        className="nav-toggle"
        variant="outline"
        aria-expanded={open}
        aria-controls="nav-links"
        onClick={() => setOpen(!open)}
      >
        Menu
      </Button>
      <div id="nav-links" className="nav-links" data-open={open}>
        {sections.map(({ title, links }) => (
          <div key={title}>
            <p className="nav-title">{title}</p>
            <ul>
              {links.map(([href, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={pathname === href ? 'page' : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
