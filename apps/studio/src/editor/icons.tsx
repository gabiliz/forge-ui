import type { ReactNode } from 'react';

/** Decorative: the control around each icon has a name. */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const LockIcon = ({ open }: { open: boolean }) => (
  <Icon>
    <rect x="4" y="9" width="12" height="8" rx="1.5" />
    <path d={open ? 'M7 9V6a3 3 0 0 1 5.8-1' : 'M7 9V6a3 3 0 0 1 6 0v3'} />
  </Icon>
);
export const UndoIcon = () => (
  <Icon>
    <path d="M7 4 3.5 7.5 7 11M4 7.5h8a4.25 4.25 0 0 1 0 8.5H8" />
  </Icon>
);
export const RedoIcon = () => (
  <Icon>
    <path d="m13 4 3.5 3.5L13 11m3-3.5H8A4.25 4.25 0 0 0 8 16h4" />
  </Icon>
);
export const CheckIcon = () => (
  <Icon>
    <circle cx="10" cy="10" r="8" />
    <path d="m6.5 10.5 2.5 2.5 4.5-5.5" />
  </Icon>
);
export const WarningIcon = () => (
  <Icon>
    <path d="M10 3 2 17h16zM10 8v4M10 14.5v.01" />
  </Icon>
);
