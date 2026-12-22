'use client';

import { useControllableState } from '@gabiliz/forge-hooks';
import {
  createContext,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  useContext,
  useId,
} from 'react';
import styles from './accordion.module.css';

interface AccordionContextValue {
  value: string[];
  toggle: (item: string) => void;
  headingLevel: 2 | 3 | 4 | 5 | 6;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

export interface AccordionProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** Lets more than one item stay open. */
  multiple?: boolean;
  /** Values of the open items. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Level of the item headings, to fit the outline of the page. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  ref?: Ref<HTMLDivElement>;
}

const none: string[] = [];

/** WAI-ARIA APG pattern: Accordion (https://www.w3.org/WAI/ARIA/apg/patterns/accordion/). */
export function Accordion({
  multiple = false,
  value: valueProp,
  defaultValue = none,
  onValueChange,
  headingLevel = 3,
  className,
  ...props
}: AccordionProps) {
  const [value, setValue] = useControllableState<string[]>({
    value: valueProp,
    defaultValue,
    onChange: onValueChange,
    name: 'Accordion',
  });
  const toggle = (item: string) => {
    if (value.includes(item)) setValue(value.filter((other) => other !== item));
    else setValue(multiple ? [...value, item] : [item]);
  };
  return (
    <AccordionContext.Provider value={{ value, toggle, headingLevel }}>
      <div
        {...props}
        className={className ? `${styles.accordion} ${className}` : styles.accordion}
      />
    </AccordionContext.Provider>
  );
}

export interface AccordionItemProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Identifies the item in the `value` of the Accordion. */
  value: string;
  /** Text of the button that opens and closes the item. */
  title: ReactNode;
  disabled?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function AccordionItem({
  value,
  title,
  disabled = false,
  children,
  className,
  ...props
}: AccordionItemProps) {
  const accordion = useContext(AccordionContext);
  if (!accordion) throw new Error('<AccordionItem> must be used inside <Accordion>.');
  const id = useId();
  const open = accordion.value.includes(value);
  const Heading = `h${accordion.headingLevel}` as const;
  return (
    <div {...props} className={className ? `${styles.item} ${className}` : styles.item}>
      <Heading className={styles.heading}>
        <button
          type="button"
          id={`${id}-button`}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          disabled={disabled}
          className={styles.button}
          onClick={() => accordion.toggle(value)}
        >
          {title}
          <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
            <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
      </Heading>
      {/* Stays in the page while closed, so what people typed inside is kept. */}
      <section
        id={`${id}-panel`}
        aria-labelledby={`${id}-button`}
        hidden={!open}
        className={styles.panel}
      >
        {children}
      </section>
    </div>
  );
}
