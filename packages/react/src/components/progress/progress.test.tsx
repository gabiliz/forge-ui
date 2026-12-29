import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Progress } from './progress.js';

describe('Progress', () => {
  it('is named by its label, and forwards native props', async () => {
    const ref = createRef<HTMLProgressElement>();
    const { container } = render(
      <Progress
        ref={ref}
        label="Upload"
        value={3}
        max={4}
        className="custom"
        aria-describedby="note"
      />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Upload' });
    expect(bar).toHaveAttribute('value', '3');
    expect(bar).toHaveAttribute('max', '4');
    expect(bar).toHaveAttribute('aria-describedby', 'note');
    expect(container.firstChild).toHaveClass('custom');
    expect(ref.current).toBe(bar);
    await expectNoAxeViolations(container);
  });

  it('is indeterminate without a value', async () => {
    const { container } = render(<Progress label="Working" />);
    const bar = screen.getByRole('progressbar', { name: 'Working' });
    expect(bar).not.toHaveAttribute('value');
    expect(bar).toHaveAttribute('max', '100');
    await expectNoAxeViolations(container);
  });
});
