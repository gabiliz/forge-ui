'use client';

import { useComposedRefs, useControllableState, useOutsidePointerDown } from '@gabiliz/forge-hooks';
import {
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import fieldStyles from '../../primitives/field.module.css';
import { keepFocus } from '../../primitives/keep-focus.js';
import { isPrintable, nextEnabled, useTypeahead } from '../../primitives/list-navigation.js';
import { useLeaving } from '../../primitives/presence.js';
import { RequiredInput } from '../../primitives/required-input.js';
import { useAnchoredPosition } from '../../primitives/use-anchored-position.js';
import styles from './select.module.css';

export interface SelectItem {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  items: SelectItem[];
  placeholder?: string;
  /** Submits the selected `value` with forms through a hidden input. */
  name?: string;
  required?: boolean;
  disabled?: boolean;
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string, item: SelectItem) => void;
  className?: string;
  id?: string;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * Picks one option from a short list. WAI-ARIA APG pattern: Combobox, "select-only"
 * (https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/).
 *
 * Focus stays on the button; the active option is exposed through `aria-activedescendant`. For long
 * lists, or when people need to search, use Combobox.
 */
export function Select({
  label,
  description,
  error,
  items,
  placeholder = 'Select an option',
  name,
  required,
  disabled,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  className,
  id,
  ref,
}: SelectProps) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const labelId = `${triggerId}-label`;
  const listboxId = `${triggerId}-listbox`;
  const descriptionId = description ? `${triggerId}-description` : undefined;
  const errorId = error ? `${triggerId}-error` : undefined;
  const optionId = (index: number) => `${triggerId}-option-${index}`;

  const [value, setValue] = useControllableState<string | null>({
    value: valueProp,
    defaultValue,
    onChange: (next) => {
      const item = items.find((candidate) => candidate.value === next);
      if (item) onValueChange?.(item.value, item);
    },
    name: 'Select',
  });
  const selectedIndex = items.findIndex((item) => item.value === value);

  const [isOpen, setOpen] = useState(false);
  const open = !useLeaving() && isOpen;
  const [activeIndex, setActiveIndex] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const { setAnchor, setPopup, popupStyle } = useAnchoredPosition({ open, matchWidth: true });
  const composedTriggerRef = useComposedRefs(triggerRef, setAnchor, ref);
  const composedPopupRef = useComposedRefs(popupRef, setPopup);
  const typeahead = useTypeahead();

  const close = () => setOpen(false);
  useOutsidePointerDown([triggerRef, popupRef], close, open);

  const move = (from: number, step: 1 | -1) =>
    setActiveIndex(nextEnabled(items.length, from, step, (i) => Boolean(items[i]?.disabled)));

  const openList = () => {
    setOpen(true);
    if (selectedIndex >= 0) setActiveIndex(selectedIndex);
    else move(0, 1);
  };

  const select = (index: number) => {
    const item = items[index];
    if (!item || item.disabled) return;
    setValue(item.value);
    close();
  };

  // Scroll the list itself. scrollIntoView could also move the page.
  useEffect(() => {
    const popup = popupRef.current;
    const option = popup?.children[activeIndex] as HTMLElement | undefined;
    if (!open || !popup || !option) return;
    const { offsetTop, offsetHeight } = option;
    if (offsetTop < popup.scrollTop) popup.scrollTop = offsetTop;
    else if (offsetTop + offsetHeight > popup.scrollTop + popup.clientHeight) {
      popup.scrollTop = offsetTop + offsetHeight - popup.clientHeight;
    }
  }, [open, activeIndex]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const { key } = event;
    if (isPrintable(event) && (key !== ' ' || typeahead.isTyping())) {
      event.preventDefault();
      const match = typeahead.search(
        key,
        items.map((item) => (item.disabled ? '' : item.label)),
        open ? activeIndex : selectedIndex,
      );
      if (!open) openList();
      if (match >= 0) setActiveIndex(match);
      return;
    }
    if (!open) {
      if (!['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Home', 'End'].includes(key)) return;
      event.preventDefault();
      openList();
      if (key === 'Home') move(0, 1);
      if (key === 'End') move(items.length - 1, -1);
      return;
    }
    switch (key) {
      case 'ArrowDown':
        move(activeIndex + 1, 1);
        break;
      case 'ArrowUp':
        move(activeIndex - 1, -1);
        break;
      case 'Home':
        move(0, 1);
        break;
      case 'End':
        move(items.length - 1, -1);
        break;
      case 'PageDown':
        move(Math.min(activeIndex + 10, items.length - 1), -1);
        break;
      case 'PageUp':
        move(Math.max(activeIndex - 10, 0), 1);
        break;
      case 'Enter':
      case ' ':
        select(activeIndex);
        break;
      case 'Escape':
        // Keep an enclosing Dialog open.
        event.stopPropagation();
        close();
        break;
      case 'Tab':
        // As in a native select: choose the active option and let the focus move on.
        select(activeIndex);
        close();
        return;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div className={className ? `${fieldStyles.field} ${className}` : fieldStyles.field}>
      <span id={labelId} className={fieldStyles.label}>
        {label}
        {required && (
          <span aria-hidden="true" className={fieldStyles.required}>
            *
          </span>
        )}
      </span>
      {description && (
        <p id={descriptionId} className={fieldStyles.description}>
          {description}
        </p>
      )}
      <div className={styles.control}>
        <button
          ref={composedTriggerRef}
          id={triggerId}
          type="button"
          role="combobox"
          aria-labelledby={labelId}
          aria-describedby={[descriptionId, errorId].filter(Boolean).join(' ') || undefined}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          disabled={disabled}
          className={`${fieldStyles.control} ${styles.trigger}`}
          onClick={(event) => {
            // Safari does not focus a button on click, and the keyboard is handled here.
            event.currentTarget.focus();
            if (open) close();
            else openList();
          }}
          onKeyDown={onKeyDown}
          // Firefox clicks a button when Space is released, even if keydown was prevented.
          onKeyUp={(event) => event.key === ' ' && event.preventDefault()}
        >
          <span
            className={selectedIndex < 0 ? `${styles.value} ${styles.placeholder}` : styles.value}
          >
            {items[selectedIndex]?.label ?? placeholder}
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            width="16"
            height="16"
            className={styles.icon}
          >
            <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
        {required && <RequiredInput value={value} disabled={disabled} fieldRef={triggerRef} />}
      </div>
      {name && <input type="hidden" name={name} value={value ?? ''} disabled={disabled} />}
      {open && (
        <div
          ref={composedPopupRef}
          id={listboxId}
          role="listbox"
          aria-labelledby={labelId}
          // The button keeps the focus.
          tabIndex={-1}
          style={popupStyle}
          className={styles.popup}
          onPointerDown={keepFocus}
          onMouseDown={keepFocus}
        >
          {items.map((item, index) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: the button handles the keyboard, per APG.
            // biome-ignore lint/a11y/useFocusableInteractive: options are never focused.
            <div
              key={item.value}
              id={optionId(index)}
              role="option"
              aria-selected={index === selectedIndex}
              aria-disabled={item.disabled || undefined}
              data-active={index === activeIndex || undefined}
              className={styles.option}
              onPointerMove={() => index !== activeIndex && !item.disabled && setActiveIndex(index)}
              onClick={() => select(index)}
            >
              {item.label}
              {index === selectedIndex && (
                <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
                  <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              )}
            </div>
          ))}
        </div>
      )}
      {error && (
        <p id={errorId} className={fieldStyles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
