import { Badge } from '@gabiliz/forge-react/badge';
import { Button } from '@gabiliz/forge-react/button';
import { type ReactNode, type RefObject, useId, useRef } from 'react';

interface GroupProps {
  title: string;
  hint?: ReactNode;
  changed: boolean;
  onReset: () => void;
  /** For content that moves the focus to the heading when what had it goes away. */
  headingRef?: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}

/** One choice of the editor. It says if it differs from the saved version, and can go back to it. */
export function Group({ title, hint, changed, onReset, headingRef, children }: GroupProps) {
  const id = useId();
  const ownRef = useRef<HTMLHeadingElement>(null);
  const heading = headingRef ?? ownRef;
  return (
    <section aria-labelledby={id} className="group">
      <div className="group-head">
        <h2 id={id} ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {changed && (
          <>
            <Badge>Changed</Badge>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Reset ${title.toLowerCase()}`}
              onClick={() => {
                // This button is about to go away, so the focus moves to the start of its group.
                heading.current?.focus();
                onReset();
              }}
            >
              Reset
            </Button>
          </>
        )}
      </div>
      {hint && <p className="hint">{hint}</p>}
      {children}
    </section>
  );
}
