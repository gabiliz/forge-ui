import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Slider } from './slider.js';

const slider = () => screen.getByRole<HTMLInputElement>('slider');
const move = (value: number) => fireEvent.change(slider(), { target: { value: String(value) } });

// Refuses anything above 80.
function Controlled() {
  const [value, setValue] = useState(10);
  return <Slider label="Level" value={value} onValueChange={(v) => v <= 80 && setValue(v)} />;
}

describe('Slider', () => {
  it('links the label and description, and forwards native props', async () => {
    const ref = createRef<HTMLInputElement>();
    const { container } = render(
      <Slider
        ref={ref}
        label="Volume"
        description="Of the alarm."
        name="volume"
        className="custom"
      />,
    );
    expect(slider()).toHaveAccessibleName('Volume');
    expect(slider()).toHaveAccessibleDescription('Of the alarm.');
    expect(slider()).toHaveAttribute('name', 'volume');
    expect(slider()).toHaveValue('50');
    expect(slider()).not.toHaveAttribute('aria-valuetext');
    expect(screen.getByText('50')).toHaveAttribute('aria-hidden', 'true');
    expect(container.firstChild).toHaveClass('custom');
    expect(ref.current).toBe(slider());
    await expectNoAxeViolations(container);
  });

  it('works uncontrolled, and formats the value', async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    render(
      <Slider
        label="Opacity"
        defaultValue={20}
        formatValue={(value) => `${value}%`}
        onValueChange={onValueChange}
        onChange={onChange}
      />,
    );
    expect(slider()).toHaveAttribute('aria-valuetext', '20%');
    move(60);
    expect(slider()).toHaveValue('60');
    expect(slider()).toHaveAttribute('aria-valuetext', '60%');
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(60);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('follows the value when controlled', () => {
    render(<Controlled />);
    move(30);
    expect(slider()).toHaveValue('30');
    move(90);
    expect(slider()).toHaveValue('30');
    expect(screen.getByText('30')).toBeInTheDocument();
  });

  it.each([
    { props: { defaultValue: 500 }, shown: '100' },
    { props: { defaultValue: 13, step: 5 }, shown: '15' },
    { props: { defaultValue: 10, min: 0, max: 10, step: 3 }, shown: '9' },
    { props: { defaultValue: 0.3, max: 1, step: 0.1 }, shown: '0.3' },
    { props: { defaultValue: 0.25, max: 1, step: 'any' }, shown: '0.25' },
  ] as const)('shows a value inside the range and on a step: $props', ({ props, shown }) => {
    render(<Slider label="Level" {...props} />);
    // jsdom does not snap to the step, so e2e checks that a browser agrees.
    expect(screen.getByText(shown)).toBeInTheDocument();
  });

  it('shows the starting value again after a form reset', async () => {
    render(
      <form>
        <Slider label="Level" defaultValue={20} />
        <button type="reset">Reset</button>
      </form>,
    );
    move(70);
    fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(screen.getByText('20')).toBeInTheDocument());
    expect(slider()).toHaveValue('20');
  });

  it('can be disabled', async () => {
    const { container } = render(<Slider label="Level" disabled />);
    expect(slider()).toBeDisabled();
    await expectNoAxeViolations(container);
  });
});
