import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Sparkline } from './sparkline.js';

const name = () => screen.getByRole('img').getAttribute('aria-label');
const markers = (container: HTMLElement) => container.querySelectorAll('svg svg:not([viewBox])');

describe('Sparkline', () => {
  it('is an image with a summary, without a tab stop', async () => {
    const { container } = render(
      <Sparkline
        label="Visits"
        locale="en-US"
        values={[1200, null, 900, 1500, 1410, Number.NaN]}
      />,
    );
    expect(name()).toBe('Visits: from 1,200 to 1,410, lowest 900, highest 1,500');
    await userEvent.tab();
    expect(document.body).toHaveFocus();
    await expectNoAxeViolations(container);
  });

  it('formats and translates the summary', () => {
    render(
      <Sparkline
        label="Vendas"
        locale="pt-BR"
        values={[0.125, 0.5]}
        format={{ style: 'percent', maximumFractionDigits: 1 }}
        labels={{
          summary: ({ label, first, last, count }) => `${label}: ${first} a ${last} (${count})`,
        }}
      />,
    );
    expect(name()).toBe('Vendas: 12,5% a 50% (2)');
  });

  it('says so when there is no value', () => {
    const { rerender } = render(<Sparkline label="Visits" values={[]} showLast />);
    expect(name()).toBe('Visits: No data');
    rerender(<Sparkline label="Visitas" values={[null]} labels={{ empty: 'sem dados' }} />);
    expect(name()).toBe('Visitas: sem dados');
  });

  it('marks the last value, and points that no line reaches', () => {
    const { container, rerender } = render(<Sparkline label="Visits" values={[1, 2, 3]} />);
    expect(markers(container)).toHaveLength(0);
    rerender(<Sparkline label="Visits" values={[1, 2, 3, null]} showLast />);
    expect(markers(container)).toHaveLength(1);
    rerender(<Sparkline label="Visits" values={[1, null, 3]} showLast />);
    expect(markers(container)).toHaveLength(2);
    rerender(<Sparkline label="Visits" values={[7]} />);
    expect(markers(container)).toHaveLength(1);
  });

  it('hydrates without a mismatch', async () => {
    const element = <Sparkline label="Visits" values={[1200, 1410]} />;
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    const errors: unknown[] = [];
    const root = await act(async () =>
      hydrateRoot(container, element, { onRecoverableError: (error) => errors.push(error) }),
    );
    expect(errors).toEqual([]);
    await act(async () => root.unmount());
  });
});
