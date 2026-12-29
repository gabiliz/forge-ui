import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Textarea } from './textarea.js';

describe('Textarea', () => {
  it('links the label, description and error, and forwards native props', async () => {
    const ref = createRef<HTMLTextAreaElement>();
    const { container } = render(
      <Textarea
        ref={ref}
        label="Notes"
        description="Shown in the pull request."
        error="Too short."
        required
        name="notes"
        className="custom"
      />,
    );
    const textarea = screen.getByRole('textbox', { name: 'Notes' });
    expect(textarea).toBeRequired();
    expect(textarea).toBeInvalid();
    expect(textarea).toHaveAccessibleDescription('Shown in the pull request. Too short.');
    expect(textarea).toHaveAttribute('rows', '3');
    expect(textarea).toHaveAttribute('name', 'notes');
    expect(textarea).not.toHaveAttribute('data-auto-grow');
    expect(container.firstChild).toHaveClass('custom');
    expect(ref.current).toBe(textarea);
    await expectNoAxeViolations(container);
  });

  it('works uncontrolled, and marks autoGrow', async () => {
    const onChange = vi.fn();
    render(<Textarea label="Notes" autoGrow rows={6} defaultValue="a" onChange={onChange} />);
    const textarea = screen.getByRole('textbox');
    await userEvent.type(textarea, '{Enter}b');
    expect(textarea).toHaveValue('a\nb');
    expect(onChange).toHaveBeenCalled();
    expect(textarea).toHaveAttribute('data-auto-grow');
    expect(textarea).not.toBeInvalid();
  });
});
