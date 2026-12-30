'use client';

import { useControllableState, useVirtualList } from '@gabiliz/forge-hooks';
import {
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import fieldStyles from '../../primitives/field.module.css';
import { keepFocus } from '../../primitives/keep-focus.js';
import { useLeaving } from '../../primitives/presence.js';
import { useAnchoredPosition } from '../../primitives/use-anchored-position.js';
import styles from './combobox.module.css';

export interface ComboboxItem {
  value: string;
  label: string;
  disabled?: boolean;
}

export type LoadItems = (
  query: string,
  options: { signal: AbortSignal },
) => Promise<ComboboxItem[]>;

export interface ComboboxLabels {
  /** Name of the button that opens the list. */
  toggle?: string;
  /** Shown in the list and announced while options load. */
  loading?: string;
  /** Shown in the list and announced when loading fails. */
  error?: string;
  /** Announced when the options change. */
  results?: (count: number) => string;
}

const countResults = (count: number) => `${count} ${count === 1 ? 'result' : 'results'} available`;

export interface ComboboxProps {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  placeholder?: string;
  /** Submits the selected `value` with forms through a hidden input. */
  name?: string;
  required?: boolean;
  disabled?: boolean;
  /** Static options, filtered on the client. */
  items?: ComboboxItem[];
  /** Async options. Called (debounced) with the current query; the previous request is aborted. */
  loadItems?: LoadItems;
  debounceMs?: number;
  /** Client-side filter for `items`. Defaults to a case- and accent-insensitive "contains". */
  filter?: (item: ComboboxItem, query: string) => boolean;
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null, item: ComboboxItem | null) => void;
  emptyMessage?: ReactNode;
  /** Replaces the built-in English text. */
  labels?: ComboboxLabels;
  /** Height of each option in px. Options are virtualized, so it must be fixed. */
  itemHeight?: number;
  className?: string;
  id?: string;
  ref?: Ref<HTMLInputElement>;
}

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const defaultFilter = (item: ComboboxItem, query: string) =>
  normalize(item.label).includes(normalize(query));

type AsyncState = { status: 'idle' | 'loading' | 'error'; items: ComboboxItem[] };

function useAsyncItems(
  loadItems: LoadItems | undefined,
  query: string,
  open: boolean,
  debounceMs: number,
) {
  const [state, setState] = useState<AsyncState>({ status: 'idle', items: [] });
  useEffect(() => {
    if (!loadItems || !open) return;
    const controller = new AbortController();
    setState((previous) => ({ ...previous, status: 'loading' }));
    const timer = setTimeout(() => {
      loadItems(query, { signal: controller.signal }).then(
        (items) => {
          if (!controller.signal.aborted) setState({ status: 'idle', items });
        },
        () => {
          if (!controller.signal.aborted) setState({ status: 'error', items: [] });
        },
      );
    }, debounceMs);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadItems, query, open, debounceMs]);
  return state;
}

/**
 * Editable combobox with a listbox popup. WAI-ARIA APG pattern: Combobox, "list autocomplete with
 * automatic selection" (https://www.w3.org/WAI/ARIA/apg/patterns/combobox/).
 *
 * - Focus stays in the input; the active option is exposed through `aria-activedescendant`.
 * - Options are virtualized (ADR 0004) and carry `aria-setsize`/`aria-posinset`.
 * - Result counts and loading state are announced through a polite live region.
 */
export function Combobox({
  label,
  description,
  error,
  placeholder,
  name,
  required,
  disabled,
  items: staticItems = [],
  loadItems,
  debounceMs = 250,
  filter = defaultFilter,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  emptyMessage = 'No results',
  labels,
  itemHeight = 36,
  className,
  id,
  ref,
}: ComboboxProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listboxId = `${inputId}-listbox`;
  const descriptionId = description ? `${inputId}-description` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const optionId = (index: number) => `${inputId}-option-${index}`;

  // Remember every item seen, so the selected label survives async result changes.
  const itemCache = useRef(new Map<string, ComboboxItem>());
  for (const item of staticItems) itemCache.current.set(item.value, item);

  const [value, setValue] = useControllableState<string | null>({
    value: valueProp,
    defaultValue,
    onChange: (next) =>
      onValueChange?.(next, next === null ? null : (itemCache.current.get(next) ?? null)),
    name: 'Combobox',
  });
  const selectedLabel = value === null ? '' : (itemCache.current.get(value)?.label ?? '');

  const [isOpen, setOpen] = useState(false);
  const open = !useLeaving() && isOpen;
  const [inputValue, setInputValue] = useState(selectedLabel);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const deferredQuery = useDeferredValue(query);

  // Keep the text in sync with the selection (including controlled updates) while not editing.
  useEffect(() => {
    if (!open) setInputValue(selectedLabel);
  }, [selectedLabel, open]);

  const asyncState = useAsyncItems(loadItems, query, open, debounceMs);
  for (const item of asyncState.items) itemCache.current.set(item.value, item);

  const results = useMemo(() => {
    if (loadItems) return asyncState.items;
    if (!deferredQuery) return staticItems;
    return staticItems.filter((item) => filter(item, deferredQuery));
  }, [loadItems, asyncState.items, staticItems, deferredQuery, filter]);

  const firstEnabled = (from: number, step: 1 | -1, wrap = true) => {
    for (let i = 0, index = from; i < results.length; i++, index += step) {
      if (wrap) index = (index + results.length) % results.length;
      else if (index < 0 || index >= results.length) break;
      if (!results[index]?.disabled) return index;
    }
    return -1;
  };

  const list = useVirtualList({ count: results.length, itemHeight, overscan: 6 });
  const { setAnchor, setPopup, popupStyle } = useAnchoredPosition({ open, matchWidth: true });

  const activate = (index: number) => {
    setActiveIndex(index);
    if (index >= 0) list.scrollToIndex(index);
  };

  // While typing, the first match becomes active so Enter picks it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs only when the result set changes.
  useEffect(() => {
    if (open && query) activate(firstEnabled(0, 1));
  }, [results]);

  const openList = (direction: 1 | -1) => {
    setQuery('');
    setOpen(true);
    const all = loadItems ? asyncState.items : staticItems;
    const selectedIndex = value === null ? -1 : all.findIndex((item) => item.value === value);
    // Results reset to the full list on open; the virtual list renders the active index in the same update.
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : direction === 1 ? 0 : all.length - 1);
    if (selectedIndex >= 0) list.scrollToIndex(selectedIndex);
  };

  const close = () => {
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
  };

  const select = (item: ComboboxItem) => {
    if (item.disabled) return;
    itemCache.current.set(item.value, item);
    setValue(item.value);
    setInputValue(item.label);
    close();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        if (!open) openList(step);
        else if (!event.altKey) activate(firstEnabled(activeIndex + step, step));
        else if (step === -1) close();
        break;
      }
      case 'PageDown':
      case 'PageUp': {
        if (!open) return;
        event.preventDefault();
        const step = event.key === 'PageDown' ? 1 : -1;
        const target = Math.min(results.length - 1, Math.max(0, activeIndex + step * 10));
        activate(firstEnabled(target, step, false));
        break;
      }
      case 'Enter': {
        const item = results[activeIndex];
        if (open && item) {
          event.preventDefault();
          select(item);
        }
        break;
      }
      case 'Escape': {
        if (open) {
          event.preventDefault();
          close();
        } else if (inputValue) {
          event.preventDefault();
          setInputValue('');
          setValue(null);
        }
        break;
      }
    }
  };

  const onBlur = () => {
    if (open) close();
    if (inputValue.trim() === '') {
      if (value !== null) setValue(null);
      setInputValue('');
    } else {
      setInputValue(selectedLabel);
    }
  };

  const loading = Boolean(loadItems) && asyncState.status === 'loading';
  const failed = Boolean(loadItems) && asyncState.status === 'error';
  const showListbox = open && results.length > 0;
  const activeItem = showListbox ? results[activeIndex] : undefined;

  let message: ReactNode = null;
  if (open && !showListbox) {
    message = loading
      ? (labels?.loading ?? 'Loading…')
      : failed
        ? (labels?.error ?? 'Could not load results.')
        : emptyMessage;
  }
  let announcement = '';
  if (open) {
    if (loading) announcement = labels?.loading ?? 'Loading results';
    else if (failed) announcement = labels?.error ?? 'Could not load results';
    else announcement = (labels?.results ?? countResults)(results.length);
  }

  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className ? `${fieldStyles.field} ${className}` : fieldStyles.field}>
      <label htmlFor={inputId} className={fieldStyles.label}>
        {label}
        {required && (
          <span aria-hidden="true" className={fieldStyles.required}>
            *
          </span>
        )}
      </label>
      {description && (
        <p id={descriptionId} className={fieldStyles.description}>
          {description}
        </p>
      )}
      <div ref={setAnchor} className={styles.control}>
        <input
          ref={ref}
          id={inputId}
          role="combobox"
          type="text"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showListbox}
          aria-controls={showListbox ? listboxId : undefined}
          aria-activedescendant={activeItem ? optionId(activeIndex) : undefined}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          aria-busy={loading || undefined}
          required={required}
          disabled={disabled}
          placeholder={placeholder}
          value={inputValue}
          className={`${fieldStyles.control} ${styles.input}`}
          onChange={(event) => {
            setInputValue(event.target.value);
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={labels?.toggle ?? 'Show suggestions'}
          aria-expanded={showListbox}
          aria-controls={showListbox ? listboxId : undefined}
          disabled={disabled}
          className={styles.toggle}
          // Blur closes the list, so a press must not move focus.
          onPointerDown={keepFocus}
          onMouseDown={keepFocus}
          onClick={() => {
            if (open) close();
            else openList(1);
            document.getElementById(inputId)?.focus();
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
            <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
      </div>
      {name && <input type="hidden" name={name} value={value ?? ''} disabled={disabled} />}

      {(showListbox || message) && (
        <div ref={setPopup} style={popupStyle} className={styles.popup}>
          {showListbox ? (
            <div
              ref={list.scrollRef}
              id={listboxId}
              role="listbox"
              aria-labelledby={inputId}
              className={styles.listbox}
              style={{ maxHeight: itemHeight * 8 }}
              onPointerDown={keepFocus}
              onMouseDown={keepFocus}
            >
              <div style={{ height: list.totalHeight, position: 'relative' }}>
                {list.items.map(({ index, start }) => {
                  const item = results[index];
                  if (!item) return null;
                  return (
                    // Keyboard interaction lives on the input (aria-activedescendant), per APG.
                    // biome-ignore lint/a11y/useKeyWithClickEvents: see above.
                    // biome-ignore lint/a11y/useFocusableInteractive: options are never focused; the input owns focus.
                    <div
                      key={item.value}
                      id={optionId(index)}
                      role="option"
                      aria-selected={item.value === value}
                      aria-disabled={item.disabled || undefined}
                      aria-setsize={results.length}
                      aria-posinset={index + 1}
                      data-active={index === activeIndex || undefined}
                      className={styles.option}
                      style={{ height: itemHeight, transform: `translateY(${start}px)` }}
                      onPointerMove={() =>
                        index !== activeIndex && !item.disabled && setActiveIndex(index)
                      }
                      onClick={() => select(item)}
                    >
                      <span className={styles.optionLabel}>{item.label}</span>
                      {item.value === value && (
                        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
                          <path
                            d="M3 8.5l3 3 7-7"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                          />
                        </svg>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className={styles.message}>{message}</div>
          )}
        </div>
      )}

      <div role="status" className={styles.srOnly}>
        {announcement}
      </div>
      {error && (
        <p id={errorId} className={fieldStyles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
