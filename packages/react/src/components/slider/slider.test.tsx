import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Slider, type SliderProps } from './slider.js';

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
    { props: { defaultValue: 0.3, max: 0.3, step: 0.1 }, shown: '0.3' },
    { props: { defaultValue: 0.6, max: 0.6, step: 0.1 }, shown: '0.6' },
    { props: { defaultValue: 0.7, max: 0.7, step: 0.1 }, shown: '0.7' },
    { props: { defaultValue: 0.35, max: 1, step: 0.1 }, shown: '0.4' },
    { props: { defaultValue: 3e-11, max: 1e-10, step: 1e-11 }, shown: '3e-11' },
    { props: { defaultValue: 8, min: -10, max: 10, step: 3 }, shown: '8' },
    { props: { defaultValue: 100, min: -10, max: 10, step: 3 }, shown: '8' },
    { props: { defaultValue: -0.2, min: -0.3, max: 0, step: 0.1 }, shown: '-0.2' },
    { props: { defaultValue: 2.4, step: 0 }, shown: '2' },
    { props: { defaultValue: 0.25, max: 1, step: 'any' }, shown: '0.25' },
  ] as const)('shows a value inside the range and on a step: $props', ({ props, shown }) => {
    render(<Slider label="Level" {...props} />);
    // The input holds, and so a form sends, the same number as the text.
    expect(slider()).toHaveValue(shown);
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

  const percent = (value: number) => `${value}%`;
  const agrees = (value: string) => {
    expect(slider()).toHaveValue(value);
    expect(slider()).toHaveAttribute('aria-valuetext', `${value}%`);
    expect(screen.getByText(`${value}%`)).toBeInTheDocument();
    const form = slider().form as HTMLFormElement;
    expect(new FormData(form).get('level')).toBe(value);
  };
  const inForm = (props: Partial<SliderProps>) => (
    <form>
      <Slider label="Level" name="level" formatValue={percent} {...props} />
    </form>
  );

  it.each([
    { mode: 'uncontrolled', props: { defaultValue: 80 } },
    { mode: 'controlled', props: { value: 80 } },
  ])('keeps text and form value together when the range changes, $mode', ({ props }) => {
    const { rerender } = render(inForm(props));
    agrees('80');
    rerender(inForm({ ...props, max: 20 }));
    agrees('20');
    rerender(inForm({ ...props, max: 100 }));
    agrees('80');
    rerender(inForm({ ...props, min: 90 }));
    agrees('90');
    rerender(inForm({ ...props, step: 30 }));
    agrees('90');
    rerender(inForm({ ...props, step: 'any' }));
    agrees('80');
  });

  it('keeps the middle it started at when the range changes', () => {
    const { rerender } = render(inForm({}));
    rerender(inForm({ max: 200 }));
    agrees('50');
    rerender(inForm({ max: 20 }));
    agrees('20');
  });

  it('keeps a controlled value through a form reset', async () => {
    const onValueChange = vi.fn();
    render(inForm({ value: 70, onValueChange }));
    (slider().form as HTMLFormElement).reset();
    await new Promise((resolve) => setTimeout(resolve));
    agrees('70');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('agrees after a form reset when the range changed', async () => {
    const { rerender } = render(inForm({ defaultValue: 80 }));
    move(10);
    rerender(inForm({ defaultValue: 80, max: 20 }));
    act(() => (slider().form as HTMLFormElement).reset());
    await waitFor(() => agrees('20'));
  });

  it('can be disabled', async () => {
    const { container } = render(<Slider label="Level" disabled />);
    expect(slider()).toBeDisabled();
    await expectNoAxeViolations(container);
  });
});
