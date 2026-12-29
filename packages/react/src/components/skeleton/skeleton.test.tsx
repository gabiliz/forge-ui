import { render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Skeleton } from './skeleton.js';

describe('Skeleton', () => {
  it('is hidden from assistive technology, and forwards native props', async () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<Skeleton ref={ref} className="custom" data-testid="s" />);
    const skeleton = container.firstElementChild as HTMLElement;
    expect(skeleton).toHaveAttribute('aria-hidden', 'true');
    expect(skeleton).toHaveAttribute('data-shape', 'text');
    expect(skeleton).toHaveAttribute('data-testid', 's');
    expect(skeleton).toHaveClass('custom');
    expect(skeleton.children).toHaveLength(1);
    expect(ref.current).toBe(skeleton);
    await expectNoAxeViolations(container);
  });

  it('draws the lines of text, and none in a block', async () => {
    const { container, rerender } = render(<Skeleton lines={3} />);
    expect(container.firstElementChild?.children).toHaveLength(3);
    rerender(<Skeleton shape="block" lines={3} />);
    expect(container.firstElementChild).toHaveAttribute('data-shape', 'block');
    expect(container.firstElementChild?.children).toHaveLength(0);
    await expectNoAxeViolations(container);
  });
});
