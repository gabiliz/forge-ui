import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Card } from './card.js';

describe('Card', () => {
  it('is a div with no role by default', async () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(
      <Card ref={ref} className="custom">
        Report
      </Card>,
    );
    const card = screen.getByText('Report');
    expect(card.tagName).toBe('DIV');
    expect(ref.current).toBe(card);
    expect(card).toHaveClass('custom');
    expect(card).toHaveAttribute('data-variant', 'outline');
    expect(card).toHaveAttribute('data-padding', '4');
    expect(card).not.toHaveAttribute('role');
    await expectNoAxeViolations(container);
  });

  it('renders as another element and keeps the list semantics', async () => {
    const { container } = render(
      <ul>
        <Card as="li" variant="elevated" padding={0} data-testid="item">
          Report
        </Card>
      </ul>,
    );
    expect(screen.getByRole('listitem')).toBe(screen.getByTestId('item'));
    expect(screen.getByTestId('item')).toHaveAttribute('data-variant', 'elevated');
    expect(screen.getByTestId('item')).toHaveAttribute('data-padding', '0');
    await expectNoAxeViolations(container);
  });
});
