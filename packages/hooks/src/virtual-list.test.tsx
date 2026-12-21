import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useOutsidePointerDown, useVirtualList } from './index.js';

function List({ count, onReady }: { count: number; onReady?: (api: (i: number) => void) => void }) {
  const { scrollRef, items, totalHeight, scrollToIndex } = useVirtualList({
    count,
    itemHeight: 10,
    overscan: 1,
    initialViewportHeight: 50,
  });
  onReady?.(scrollToIndex);
  return (
    <div ref={scrollRef} data-testid="viewport" data-total={totalHeight}>
      {items.map((item) => (
        <div key={item.index} data-start={item.start}>
          item {item.index}
        </div>
      ))}
    </div>
  );
}

const rendered = () => screen.getAllByText(/^item/).map((el) => el.textContent);

describe('useVirtualList', () => {
  it('renders only the viewport plus overscan', () => {
    render(<List count={10_000} />);
    expect(screen.getByTestId('viewport')).toHaveAttribute('data-total', '100000');
    expect(rendered()).toEqual([
      'item 0',
      'item 1',
      'item 2',
      'item 3',
      'item 4',
      'item 5',
      'item 6',
    ]);
  });

  it('follows scroll', () => {
    render(<List count={10_000} />);
    const viewport = screen.getByTestId('viewport');
    viewport.scrollTop = 5_000;
    fireEvent.scroll(viewport);
    expect(rendered()[0]).toBe('item 499');
    expect(screen.getByText('item 500')).toHaveAttribute('data-start', '5000');
  });

  it('scrollToIndex brings a far item into the DOM in the same update', () => {
    let scrollToIndex: (i: number) => void = () => {};
    render(<List count={10_000} onReady={(fn) => (scrollToIndex = fn)} />);
    act(() => scrollToIndex(9_999));
    expect(screen.getByText('item 9999')).toBeInTheDocument();
    expect(screen.getByTestId('viewport').scrollTop).toBe(99_950);
    // Already visible: no scroll.
    act(() => scrollToIndex(9_997));
    expect(screen.getByTestId('viewport').scrollTop).toBe(99_950);
  });

  it('clamps when the list shrinks while scrolled', () => {
    let scrollToIndex: (i: number) => void = () => {};
    const { rerender } = render(<List count={1_000} onReady={(fn) => (scrollToIndex = fn)} />);
    act(() => scrollToIndex(900));
    rerender(<List count={3} />);
    expect(rendered()).toEqual(['item 0', 'item 1', 'item 2']);
  });
});

function Popover({ onOutside }: { onOutside: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useOutsidePointerDown([ref], onOutside);
  return <div ref={ref}>inside</div>;
}

describe('useOutsidePointerDown', () => {
  it('fires only for pointers outside the given elements', () => {
    const onOutside = vi.fn();
    render(
      <>
        <Popover onOutside={onOutside} />
        <p>outside</p>
      </>,
    );
    fireEvent.pointerDown(screen.getByText('inside'));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText('outside'));
    expect(onOutside).toHaveBeenCalledOnce();
  });
});
