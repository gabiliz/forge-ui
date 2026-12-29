import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Alert } from './alert.js';

describe('Alert', () => {
  it('has no role for a message that is there from the start', async () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(
      <Alert ref={ref} title="Renewal" className="custom" data-testid="alert">
        On the first day.
      </Alert>,
    );
    const alert = screen.getByTestId('alert');
    expect(ref.current).toBe(alert);
    expect(alert).toHaveClass('custom');
    expect(alert).not.toHaveAttribute('role');
    expect(alert).toHaveAttribute('data-tone', 'neutral');
    // A neutral message has no tone to tell.
    expect(alert).toHaveTextContent(/^RenewalOn the first day\.$/);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await expectNoAxeViolations(container);
  });

  it.each([
    ['polite', 'status'],
    ['assertive', 'alert'],
  ] as const)('announce="%s" gives role="%s"', async (announce, role) => {
    const { container } = render(<Alert announce={announce}>Saved.</Alert>);
    expect(screen.getByRole(role)).toHaveTextContent('Saved.');
    await expectNoAxeViolations(container);
  });

  it.each([
    ['success', 'Success: '],
    ['warning', 'Warning: '],
    ['danger', 'Error: '],
  ] as const)('tells the %s tone in text', async (tone, text) => {
    const { container } = render(
      <Alert tone={tone} announce="polite" action={<button type="button">Undo</button>}>
        Done.
      </Alert>,
    );
    expect(screen.getByRole('status').textContent).toContain(text);
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('translates the tone, and lets an explicit role win', () => {
    render(
      <Alert tone="danger" labels={{ danger: 'Erro' }} announce="polite" role="log">
        Falhou.
      </Alert>,
    );
    expect(screen.getByRole('log')).toHaveTextContent('Erro: Falhou.');
  });
});
