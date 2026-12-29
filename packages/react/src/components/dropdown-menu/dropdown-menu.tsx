'use client';

import { useComposedRefs, useControllableState, useOutsidePointerDown } from '@gabiliz/forge-hooks';
import {
  createContext,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { isPrintable, isRtl, nextEnabled, useTypeahead } from '../../primitives/list-navigation.js';
import { useLeaving } from '../../primitives/presence.js';
import { Slot } from '../../primitives/slot.js';
import { useAnchoredPosition } from '../../primitives/use-anchored-position.js';
import { Button, type ButtonProps } from '../button/button.js';
import styles from './dropdown-menu.module.css';

type InitialFocus = 'first' | 'last';

interface RootContextValue {
  open: InitialFocus | null;
  setOpen: (open: InitialFocus | null) => void;
  /** Closes every level and returns focus to the trigger. */
  closeAll: () => void;
  menuId: string;
  triggerId: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  position: ReturnType<typeof useAnchoredPosition>;
}

/** One per open menu, so items know which submenu is open next to them. */
interface LevelContextValue {
  openSub: string | null;
  setOpenSub: (id: string | null) => void;
  hoverTimer: RefObject<ReturnType<typeof setTimeout> | undefined>;
}

const RootContext = createContext<RootContextValue | null>(null);
const LevelContext = createContext<LevelContextValue | null>(null);

function useRoot(component: string): RootContextValue {
  const context = useContext(RootContext);
  if (!context) throw new Error(`<${component}> must be used inside <DropdownMenu>.`);
  return context;
}

function useLevel(component: string): LevelContextValue {
  const context = useContext(LevelContext);
  if (!context) throw new Error(`<${component}> must be used inside <DropdownMenuContent>.`);
  return context;
}

export interface DropdownMenuProps {
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * A button that opens a list of actions. WAI-ARIA APG pattern: Menu Button
 * (https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/).
 *
 * Focus moves between the items with the arrow keys or by typing. For choosing a value in a form,
 * use Select.
 */
export function DropdownMenu({
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
}: DropdownMenuProps) {
  const [isOpen, setOpenState] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
    name: 'DropdownMenu',
  });
  const open = !useLeaving() && isOpen;
  const [initialFocus, setInitialFocus] = useState<InitialFocus>('first');
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const position = useAnchoredPosition({ open });

  const setOpen = (next: InitialFocus | null) => {
    if (next) setInitialFocus(next);
    setOpenState(next !== null);
  };
  return (
    <RootContext.Provider
      value={{
        open: open ? initialFocus : null,
        setOpen,
        closeAll: () => {
          setOpen(null);
          triggerRef.current?.focus({ preventScroll: true });
        },
        menuId: `${id}-menu`,
        triggerId: `${id}-trigger`,
        triggerRef,
        position,
      }}
    >
      {children}
    </RootContext.Provider>
  );
}

export type DropdownMenuTriggerProps = Omit<ButtonProps, 'id'>;

export function DropdownMenuTrigger({
  onClick,
  onKeyDown,
  ref,
  ...props
}: DropdownMenuTriggerProps) {
  const { open, setOpen, closeAll, menuId, triggerId, triggerRef, position } =
    useRoot('DropdownMenuTrigger');
  const composedRef = useComposedRefs(triggerRef, position.setAnchor, ref);
  return (
    <Button
      variant="outline"
      aria-haspopup="menu"
      aria-expanded={open !== null}
      aria-controls={open ? menuId : undefined}
      {...props}
      id={triggerId}
      ref={composedRef}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (open) closeAll();
        else setOpen('first');
      }}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(event);
        if (event.defaultPrevented || props.loading) return;
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        setOpen(event.key === 'ArrowDown' ? 'first' : 'last');
      }}
    />
  );
}

interface MenuListProps extends HTMLAttributes<HTMLDivElement> {
  /** Which item gets the focus on mount. Null leaves it where it is (submenus opened by hover). */
  initialFocus: InitialFocus | null;
  /** Closes this level only. */
  onClose: () => void;
  isSubmenu?: boolean;
  setPopup: (node: HTMLElement | null) => void;
  ref?: Ref<HTMLDivElement> | undefined;
}

/** Enabled items of one menu, without those of its submenus. */
const getItems = (menu: HTMLElement) =>
  [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')].filter(
    (item) => item.closest('[role="menu"]') === menu,
  );

function MenuList({
  initialFocus,
  onClose,
  isSubmenu = false,
  setPopup,
  onKeyDown,
  className,
  ref,
  ...props
}: MenuListProps) {
  const { closeAll } = useRoot('DropdownMenuContent');
  const menuRef = useRef<HTMLDivElement>(null);
  const composedRef = useComposedRefs(menuRef, setPopup, ref);
  const [openSub, setOpenSub] = useState<string | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const typeahead = useTypeahead();

  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  useEffect(() => {
    if (!menuRef.current || !initialFocus) return;
    const item = getItems(menuRef.current).at(initialFocus === 'first' ? 0 : -1);
    // The menu is positioned after this, so scrolling to it now would move the page.
    (item ?? menuRef.current).focus({ preventScroll: true });
  }, [initialFocus]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const menu = event.currentTarget;
    // Events from a submenu bubble through here too. It has already handled them.
    if (event.defaultPrevented || (event.target as Element).closest('[role="menu"]') !== menu) {
      return;
    }
    const items = getItems(menu);
    const current = items.indexOf(event.target as HTMLElement);
    const focusItem = (index: number) => items[index]?.focus();
    const { key } = event;

    if (isPrintable(event) && (key !== ' ' || typeahead.isTyping())) {
      focusItem(
        typeahead.search(
          key,
          items.map((item) => item.textContent ?? ''),
          current,
        ),
      );
    } else if (key === 'ArrowDown') {
      focusItem(nextEnabled(items.length, current + 1, 1));
    } else if (key === 'ArrowUp') {
      focusItem(nextEnabled(items.length, current < 0 ? -1 : current - 1, -1));
    } else if (key === 'Home') {
      focusItem(0);
    } else if (key === 'End') {
      focusItem(items.length - 1);
    } else if (key === 'Enter' || key === ' ') {
      items[current]?.click();
    } else if (key === 'Escape') {
      onClose();
    } else if (isSubmenu && key === (isRtl(menu) ? 'ArrowRight' : 'ArrowLeft')) {
      onClose();
    } else if (key === 'Tab') {
      // Focus goes back to the trigger, and the browser moves it on from there.
      closeAll();
      return;
    } else {
      return;
    }
    event.preventDefault();
    // Keep an enclosing Dialog open.
    event.stopPropagation();
  };

  return (
    <LevelContext.Provider value={{ openSub, setOpenSub, hoverTimer }}>
      <div
        {...props}
        ref={composedRef}
        role="menu"
        aria-orientation="vertical"
        tabIndex={-1}
        className={className ? `${styles.menu} ${className}` : styles.menu}
        onKeyDown={handleKeyDown}
      />
    </LevelContext.Provider>
  );
}

export interface DropdownMenuContentProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
}

export function DropdownMenuContent({ style, ref, ...props }: DropdownMenuContentProps) {
  const { open, closeAll, menuId, triggerId, triggerRef, position } =
    useRoot('DropdownMenuContent');
  const menuRef = useRef<HTMLDivElement>(null);
  const composedRef = useComposedRefs(menuRef, ref);
  useOutsidePointerDown([menuRef, triggerRef], closeAll, open !== null);
  if (!open) return null;
  return (
    <MenuList
      aria-labelledby={triggerId}
      {...props}
      id={menuId}
      ref={composedRef}
      setPopup={position.setPopup}
      style={{ ...position.popupStyle, ...style }}
      initialFocus={open}
      onClose={closeAll}
    />
  );
}

/**
 * Focus follows the mouse, as in native menus. `then` runs once the pointer rests on the item.
 * Listens to moves, not enters, so a menu that opens under a still pointer keeps its first item.
 */
function useHoverFocus({ hoverTimer, openSub }: LevelContextValue, then?: () => void) {
  const cancel = () => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = undefined;
  };
  return {
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const item = event.currentTarget;
      const focused = document.activeElement === item;
      if (event.pointerType === 'touch' || hoverTimer.current || (focused && !then)) return;
      // With a submenu open, the pointer may only be crossing this item on its way there.
      if (!openSub && !focused) item.focus({ preventScroll: true });
      if (!openSub && !then) return;
      hoverTimer.current = setTimeout(() => {
        hoverTimer.current = undefined;
        item.focus({ preventScroll: true });
        then?.();
      }, 150);
    },
    onPointerLeave: cancel,
  };
}

export interface DropdownMenuItemProps
  extends Omit<
    HTMLAttributes<HTMLDivElement>,
    'onSelect' | 'onClick' | 'onFocus' | 'onPointerMove' | 'onPointerLeave'
  > {
  /** Runs on click, Enter or Space. Call `event.preventDefault()` to keep the menu open. */
  onSelect?: (event: MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  /** `danger` is for actions that delete or cannot be undone. */
  tone?: 'default' | 'danger';
  /** Render the child element (for example a link) as the item. */
  asChild?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export function DropdownMenuItem({
  onSelect,
  disabled = false,
  tone = 'default',
  asChild = false,
  className,
  ...props
}: DropdownMenuItemProps) {
  const { setOpen, triggerRef } = useRoot('DropdownMenuItem');
  const level = useLevel('DropdownMenuItem');
  const hover = useHoverFocus(level);
  const itemProps = {
    ...props,
    ...(disabled ? { 'aria-disabled': true } : hover),
    role: 'menuitem',
    tabIndex: -1,
    'data-tone': tone,
    className: className ? `${styles.item} ${className}` : styles.item,
    onFocus: () => level.setOpenSub(null),
    onClick: (event: MouseEvent<HTMLDivElement>) => {
      const item = event.currentTarget;
      if (disabled) {
        event.preventDefault();
        return;
      }
      // Focus returns to the trigger first, so onSelect can move it elsewhere, for example to a Dialog.
      triggerRef.current?.focus({ preventScroll: true });
      onSelect?.(event);
      if (event.defaultPrevented) item.focus({ preventScroll: true });
      else setOpen(null);
    },
  };
  return asChild ? <Slot {...(itemProps as object)} /> : <div {...itemProps} />;
}

export interface DropdownMenuSeparatorProps extends HTMLAttributes<HTMLHRElement> {}

export function DropdownMenuSeparator({ className, ...props }: DropdownMenuSeparatorProps) {
  return (
    <hr {...props} className={className ? `${styles.separator} ${className}` : styles.separator} />
  );
}

export interface DropdownMenuSubProps {
  /** Text of the item that opens the submenu. */
  label: ReactNode;
  disabled?: boolean;
  children: ReactNode;
}

/** An item that opens another menu. Submenus can be nested. */
export function DropdownMenuSub({ label, disabled = false, children }: DropdownMenuSubProps) {
  const level = useLevel('DropdownMenuSub');
  const id = useId();
  const itemRef = useRef<HTMLDivElement>(null);
  const open = level.openSub === id;
  const [initialFocus, setInitialFocus] = useState<InitialFocus | null>(null);
  const [rtl, setRtl] = useState(false);
  const { setAnchor, setPopup, popupStyle } = useAnchoredPosition({
    open,
    placement: rtl ? 'left-start' : 'right-start',
  });
  const composedRef = useComposedRefs(itemRef, setAnchor);

  const openSub = (focus: InitialFocus | null) => {
    if (disabled) return;
    if (itemRef.current) setRtl(isRtl(itemRef.current));
    setInitialFocus(focus);
    level.setOpenSub(id);
    // Already open because of the mouse.
    const menu = open && focus && document.getElementById(`${id}-menu`);
    if (menu) getItems(menu)[0]?.focus();
  };
  const hover = useHoverFocus(level, open ? undefined : () => openSub(null));
  return (
    <>
      <div
        ref={composedRef}
        id={`${id}-item`}
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        aria-disabled={disabled || undefined}
        tabIndex={-1}
        className={styles.item}
        {...(disabled ? {} : hover)}
        onFocus={() => !open && level.setOpenSub(null)}
        // Enter and Space also arrive as clicks, with no pointer: those move focus into the submenu.
        onClick={(event) => openSub(event.detail === 0 ? 'first' : null)}
        onKeyDown={(event) => {
          if (event.key !== (isRtl(event.currentTarget) ? 'ArrowLeft' : 'ArrowRight')) return;
          event.preventDefault();
          event.stopPropagation();
          openSub('first');
        }}
      >
        <span>{label}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" className={styles.arrow}>
          <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </div>
      {open && (
        <MenuList
          id={`${id}-menu`}
          aria-labelledby={`${id}-item`}
          isSubmenu
          setPopup={setPopup}
          style={popupStyle}
          initialFocus={initialFocus}
          onClose={() => {
            level.setOpenSub(null);
            itemRef.current?.focus({ preventScroll: true });
          }}
        >
          {children}
        </MenuList>
      )}
    </>
  );
}
