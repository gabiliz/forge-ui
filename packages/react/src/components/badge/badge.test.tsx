import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Badge } from './badge.js';

describe('Badge', () => {
  it('is a plain span with a tone', async () => {
    const ref = createRef<HTMLSpanElement>();
    const { container } = render(
      <p>
        Release{' '}
        <Badge ref={ref} className="custom" title="State">
          Draft
        </Badge>
      </p>,
    );
    const badge = screen.getByText('Draft');
    expect(badge.tagName).toBe('SPAN');
    expect(ref.current).toBe(badge);
    expect(badge).toHaveClass('custom');
    expect(badge).toHaveAttribute('title', 'State');
    expect(badge).toHaveAttribute('data-tone', 'neutral');
    expect(badge).not.toHaveAttribute('role');
    await expectNoAxeViolations(container);
  });

  it('sets the tone', () => {
    render(<Badge tone="success">Published</Badge>);
    expect(screen.getByText('Published')).toHaveAttribute('data-tone', 'success');
  });
});
