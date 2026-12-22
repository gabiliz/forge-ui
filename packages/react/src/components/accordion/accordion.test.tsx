import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Accordion, AccordionItem, type AccordionProps } from './accordion.js';

const example = (props: Omit<AccordionProps, 'children'>) => (
  <Accordion {...props}>
    <AccordionItem value="shipping" title="Shipping">
      <input aria-label="Zip code" />
    </AccordionItem>
    <AccordionItem value="returns" title="Returns">
      30 days
    </AccordionItem>
    <AccordionItem value="gifts" title="Gifts" disabled>
      Soon
    </AccordionItem>
  </Accordion>
);
const button = (name: string) => screen.getByRole('button', { name });

describe('Accordion', () => {
  it('opens one item at a time and keeps what was typed in a closed one', async () => {
    const onValueChange = vi.fn();
    const { container } = render(example({ defaultValue: ['shipping'], onValueChange }));
    await userEvent.type(screen.getByLabelText('Zip code'), '01310');
    await userEvent.click(button('Returns'));
    expect(button('Shipping')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('region', { name: 'Returns' })).toBeVisible();
    await expectNoAxeViolations(container);
    await userEvent.click(button('Shipping'));
    expect(screen.getByLabelText('Zip code')).toHaveValue('01310');
    await userEvent.click(button('Shipping'));
    expect(screen.queryByRole('region')).toBeNull();
    expect(onValueChange.mock.calls).toEqual([[['returns']], [['shipping']], [[]]]);
  });

  it('can keep several open, and disables items', async () => {
    render(example({ multiple: true, headingLevel: 2 }));
    await userEvent.click(button('Shipping'));
    await userEvent.click(button('Returns'));
    expect(screen.getAllByRole('region')).toHaveLength(2);
    expect(button('Gifts')).toBeDisabled();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);
  });
});
