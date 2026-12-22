'use client';

import { useControllableState } from '@gabiliz/forge-hooks';
import {
  type ButtonHTMLAttributes,
  createContext,
  type HTMLAttributes,
  type KeyboardEvent,
  type Ref,
  useContext,
  useId,
} from 'react';
import { isRtl, nextEnabled } from '../../primitives/list-navigation.js';
import styles from './tabs.module.css';

interface TabsContextValue {
  value: string;
  setValue: (value: string) => void;
  orientation: 'horizontal' | 'vertical';
  tabId: (value: string) => string;
  panelId: (value: string) => string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(component: string): TabsContextValue {
  const context = useContext(TabsContext);
  if (!context) throw new Error(`<${component}> must be used inside <Tabs>.`);
  return context;
}

interface TabsBaseProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  onValueChange?: (value: string) => void;
  orientation?: 'horizontal' | 'vertical';
  ref?: Ref<HTMLDivElement>;
}

/** One of `value` and `defaultValue` is required, because one tab is always selected. */
export type TabsProps = TabsBaseProps &
  ({ value: string; defaultValue?: never } | { value?: never; defaultValue: string });

/**
 * WAI-ARIA APG pattern: Tabs (https://www.w3.org/WAI/ARIA/apg/patterns/tabs/), with automatic
 * activation: the arrow keys move the focus and select the tab.
 */
export function Tabs({
  value: valueProp,
  defaultValue,
  onValueChange,
  orientation = 'horizontal',
  className,
  ...props
}: TabsProps) {
  const id = useId();
  const [value, setValue] = useControllableState<string>({
    value: valueProp,
    defaultValue: defaultValue ?? '',
    onChange: onValueChange,
    name: 'Tabs',
  });
  // Encoded because aria-controls splits ids at spaces.
  const tabId = (tab: string) => `${id}-tab-${encodeURIComponent(tab)}`;
  const panelId = (tab: string) => `${id}-panel-${encodeURIComponent(tab)}`;
  return (
    <TabsContext.Provider value={{ value, setValue, orientation, tabId, panelId }}>
      <div
        {...props}
        data-orientation={orientation}
        className={className ? `${styles.tabs} ${className}` : styles.tabs}
      />
    </TabsContext.Provider>
  );
}

/** Needs an accessible name: `aria-label` or `aria-labelledby`. */
export type TabListProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> } & (
    | { 'aria-label': string }
    | { 'aria-labelledby': string }
  );

export function TabList({ onKeyDown, className, ...props }: TabListProps) {
  const { orientation } = useTabsContext('TabList');

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    const list = event.currentTarget;
    const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]:not(:disabled)')];
    const current = tabs.indexOf(event.target as HTMLElement);
    if (current < 0) return;

    let [previous, next] = ['ArrowUp', 'ArrowDown'];
    if (orientation === 'horizontal') {
      [previous, next] = isRtl(list) ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    }
    let index: number;
    if (event.key === next) index = nextEnabled(tabs.length, current + 1, 1);
    else if (event.key === previous) index = nextEnabled(tabs.length, current - 1, -1);
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = tabs.length - 1;
    else return;
    event.preventDefault();
    tabs[index]?.focus();
    tabs[index]?.click();
  };

  return (
    <div
      {...props}
      role="tablist"
      aria-orientation={orientation}
      className={className ? `${styles.list} ${className}` : styles.list}
      onKeyDown={handleKeyDown}
    />
  );
}

export interface TabProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'id'> {
  /** Links the tab to the TabPanel with the same value. */
  value: string;
  ref?: Ref<HTMLButtonElement>;
}

export function Tab({ value, onClick, className, ...props }: TabProps) {
  const tabs = useTabsContext('Tab');
  const selected = tabs.value === value;
  return (
    <button
      {...props}
      type="button"
      role="tab"
      id={tabs.tabId(value)}
      aria-selected={selected}
      // The other panels are not in the page, so there is nothing to point to.
      aria-controls={selected ? tabs.panelId(value) : undefined}
      tabIndex={selected ? 0 : -1}
      className={className ? `${styles.tab} ${className}` : styles.tab}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) tabs.setValue(value);
      }}
    />
  );
}

export interface TabPanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'id'> {
  value: string;
  /** Keeps the panel in the page while hidden, so its state (for example a form) is not lost. */
  keepMounted?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export function TabPanel({ value, keepMounted = false, className, ...props }: TabPanelProps) {
  const tabs = useTabsContext('TabPanel');
  const selected = tabs.value === value;
  if (!selected && !keepMounted) return null;
  return (
    <div
      {...props}
      role="tabpanel"
      id={tabs.panelId(value)}
      aria-labelledby={tabs.tabId(value)}
      hidden={!selected}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: lets the keyboard reach and scroll panels without interactive content (APG).
      tabIndex={0}
      className={className ? `${styles.panel} ${className}` : styles.panel}
    />
  );
}
