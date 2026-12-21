import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Box } from './box.js';
import { Portal } from './portal.js';
import { Slot } from './slot.js';
import { Text } from './text.js';
import { VisuallyHidden } from './visually-hidden.js';

describe('Slot', () => {
  it('renders the child with merged props instead of its own element', () => {
    render(
      <Slot className="slot" data-slot="" aria-label="from slot">
        <a href="/home" className="child" aria-label="from child">
          Home
        </a>
      </Slot>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveClass('slot', 'child');
    expect(link).toHaveAttribute('data-slot');
    expect(link).toHaveAccessibleName('from child'); // child wins for plain props
  });

  it('chains handlers, child first, and respects preventDefault', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    const { rerender } = render(
      <Slot onClick={() => calls.push('slot')}>
        <button type="button" onClick={() => calls.push('child')}>
          go
        </button>
      </Slot>,
    );
    await user.click(screen.getByRole('button'));
    expect(calls).toEqual(['child', 'slot']);

    calls.length = 0;
    rerender(
      <Slot onClick={() => calls.push('slot')}>
        <button type="button" onClick={(event) => event.preventDefault()}>
          go
        </button>
      </Slot>,
    );
    await user.click(screen.getByRole('button'));
    expect(calls).toEqual([]);
  });

  it('composes its ref with the child ref', () => {
    const slotRef = createRef<HTMLElement>();
    const childRef = createRef<HTMLButtonElement>();
    render(
      <Slot ref={slotRef}>
        <button type="button" ref={childRef}>
          x
        </button>
      </Slot>,
    );
    expect(slotRef.current).toBe(screen.getByRole('button'));
    expect(childRef.current).toBe(screen.getByRole('button'));
  });

  it('logs and renders nothing for a non-element child', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(<Slot>just text</Slot>);
    expect(container).toBeEmptyDOMElement();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('asChild'));
    error.mockRestore();
  });
});

describe('Box / Text (polymorphic)', () => {
  it('renders the element given by `as` with its attributes and ref', () => {
    const ref = createRef<HTMLAnchorElement>();
    render(
      <Box as="a" href="/docs" ref={ref}>
        Docs
      </Box>,
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/docs');
    expect(ref.current).toBeInstanceOf(HTMLAnchorElement);
  });

  it('Text maps style props to data attributes', () => {
    render(
      <Text as="h2" size="2xl" weight="bold" tone="muted">
        Title
      </Text>,
    );
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveAttribute('data-size', '2xl');
    expect(heading).toHaveAttribute('data-tone', 'muted');
  });
});

// Compile-time checks: `pnpm typecheck` fails if any of these stop erroring.
function _polymorphicTypeTests() {
  const buttonRef = createRef<HTMLButtonElement>();
  return (
    <>
      <Box as="a" href="/ok" />
      <Box as="button" type="submit" ref={buttonRef} />
      {/* @ts-expect-error `href` is not a div attribute */}
      <Box as="div" href="/nope" />
      {/* @ts-expect-error a button ref does not fit an anchor */}
      <Box as="a" ref={buttonRef} />
      {/* @ts-expect-error unknown size */}
      <Text size="huge" />
      <Text as="label" htmlFor="x" tone="danger" />
    </>
  );
}

describe('VisuallyHidden', () => {
  it('stays in the accessibility tree', () => {
    render(
      <button type="button">
        <VisuallyHidden>Close dialog</VisuallyHidden>
        <span aria-hidden="true">×</span>
      </button>,
    );
    expect(screen.getByRole('button')).toHaveAccessibleName('Close dialog');
  });
});

describe('Portal', () => {
  it('renders into a dedicated host on document.body and cleans up', () => {
    const { unmount } = render(
      <Portal>
        <span>ported</span>
      </Portal>,
    );
    const host = screen.getByText('ported').parentElement;
    expect(host).toHaveAttribute('data-forge-portal');
    expect(host?.parentElement).toBe(document.body);
    unmount();
    expect(document.querySelector('[data-forge-portal]')).toBeNull();
  });
});
