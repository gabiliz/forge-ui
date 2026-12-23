import { Button } from '@gabiliz/forge-react/button';
import { Popover, PopoverContent, PopoverTrigger } from '@gabiliz/forge-react/popover';
import { TextField } from '@gabiliz/forge-react/text-field';
import { parseColor, type Rgba, toHex } from '@gabiliz/forge-shared';
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useState } from 'react';

/** Hue 0-360, the rest 0-1. It is what the picker shows: brightness goes up, saturation right. */
interface Hsva {
  h: number;
  s: number;
  v: number;
  a: number;
}

function toHsva({ r, g, b, a }: Rgba): Hsva {
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  let h = 0;
  if (range > 0) {
    if (max === r) h = ((g - b) / range + 6) % 6;
    else if (max === g) h = (b - r) / range + 2;
    else h = (r - g) / range + 4;
  }
  return { h: h * 60, s: max === 0 ? 0 : range / max, v: max / 255, a };
}

function fromHsva({ h, s, v, a }: Hsva): string {
  const channel = (offset: number) => {
    const k = (offset + h / 60) % 6;
    return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return toHex({ r: channel(5), g: channel(3), b: channel(1), a });
}

/** Any color CSS knows (`tomato`, `#f00`, `hsl(…)`, `oklch(…)`) in the hex format tokens use. */
export function parseCssColor(text: string): string | null {
  const known = parseColor(text);
  if (known) return toHex(known);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d');
  if (!context) return null;
  // The canvas ignores a color it cannot read, so the one set before stays.
  const read = (before: string) => {
    context.fillStyle = before;
    context.fillStyle = text;
    return String(context.fillStyle);
  };
  const color = read('#000000');
  if (color !== read('#ffffff')) return null;
  const parsed = parseColor(color);
  if (parsed) return toHex(parsed);
  context.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
  return toHex({ r, g, b, a: a / 255 });
}

interface EyeDropper {
  open: () => Promise<{ sRGBHex: string }>;
}
/** Only in Chrome and Edge. */
const EyeDropperApi = (window as { EyeDropper?: new () => EyeDropper }).EyeDropper;

export interface ColorSuggestion {
  name: string;
  color: string;
}

interface PickerProps {
  value: string;
  onChange: (value: string) => void;
  /** Shows the opacity slider. */
  alpha: boolean;
  suggestions?: readonly ColorSuggestion[] | undefined;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const percent = (value: number) => Math.round(value * 100);

function Picker({ value, onChange, alpha, suggestions }: PickerProps) {
  const [picked, setPicked] = useState<Hsva>({ h: 220, s: 0.8, v: 0.8, a: 1 });
  // Gray and black have no hue. Keeping what was picked stops the hue from jumping back to red.
  const external = parseColor(value);
  const current = external && fromHsva(picked) !== toHex(external) ? toHsva(external) : picked;
  const { h, s, v, a } = current;

  const pick = (change: Partial<Hsva>) => {
    const next = { ...current, ...change };
    setPicked(next);
    onChange(fromHsva(next));
  };
  const pickAt = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    pick({
      s: clamp((event.clientX - box.left) / box.width),
      v: clamp(1 - (event.clientY - box.top) / box.height),
    });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.1 : 0.01;
    const change = {
      ArrowRight: { s: clamp(s + step) },
      ArrowLeft: { s: clamp(s - step) },
      ArrowUp: { v: clamp(v + step) },
      ArrowDown: { v: clamp(v - step) },
    }[event.key];
    if (!change) return;
    event.preventDefault();
    pick(change);
  };

  return (
    <div className="picker" dir="ltr" style={{ '--picker-hue': h } as CSSProperties}>
      <div
        className="picker-area"
        role="slider"
        tabIndex={0}
        aria-label="Saturation and brightness"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent(s)}
        aria-valuetext={`Saturation ${percent(s)}%, brightness ${percent(v)}%`}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pickAt(event);
        }}
        onPointerMove={(event) =>
          event.currentTarget.hasPointerCapture(event.pointerId) && pickAt(event)
        }
      >
        <span
          className="picker-thumb"
          style={{
            insetInlineStart: `${s * 100}%`,
            insetBlockStart: `${(1 - v) * 100}%`,
            backgroundColor: fromHsva({ ...current, a: 1 }),
          }}
        />
      </div>
      <label className="picker-slider">
        Hue
        <input
          type="range"
          className="picker-hue"
          min={0}
          max={359}
          value={Math.round(h) % 360}
          onChange={(event) => pick({ h: Number(event.target.value) })}
        />
      </label>
      {alpha && (
        <label className="picker-slider">
          Opacity
          <input
            type="range"
            min={0}
            max={100}
            value={percent(a)}
            aria-valuetext={`${percent(a)}%`}
            onChange={(event) => pick({ a: Number(event.target.value) / 100 })}
          />
        </label>
      )}
      {suggestions && (
        <fieldset className="swatches">
          <legend>Suggestions</legend>
          {suggestions.map(({ name, color }) => (
            <SwatchButton
              key={color}
              label={name}
              color={color}
              pressed={color === value}
              onClick={() => onChange(color)}
            />
          ))}
        </fieldset>
      )}
      {EyeDropperApi && (
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            try {
              const { sRGBHex } = await new EyeDropperApi().open();
              const color = parseCssColor(sRGBHex);
              if (color) onChange(color);
            } catch {
              // Escape closes the eyedropper by rejecting.
            }
          }}
        >
          Pick from the screen
        </Button>
      )}
    </div>
  );
}

export function SwatchButton({
  label,
  color,
  pressed,
  onClick,
}: {
  label: string;
  color: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="swatch-button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      style={{ backgroundColor: color }}
      onClick={onClick}
    />
  );
}

interface ColorInputProps extends Omit<PickerProps, 'alpha'> {
  label: string;
  error?: string | undefined;
  invalid?: boolean;
  alpha?: boolean;
}

/** A color as text, next to a button that shows it and opens the picker. */
export function ColorInput({
  label,
  error,
  invalid,
  value,
  onChange,
  alpha = false,
  suggestions,
}: ColorInputProps) {
  const color = parseColor(value);
  return (
    <div className="color-field">
      <Popover>
        <TextField
          label={label}
          error={error}
          {...(invalid && { 'aria-invalid': true })}
          value={value}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value.trim())}
          // After typing, because "red" is also the start of other words.
          onBlur={() => {
            const parsed = color ? null : parseCssColor(value);
            if (parsed) onChange(parsed);
          }}
        />
        <PopoverTrigger
          variant="outline"
          className="color-trigger"
          aria-label={`Pick ${label}`}
          style={{ backgroundColor: color ? value : undefined }}
        />
        <PopoverContent aria-label={`Pick ${label}`}>
          <Picker value={value} onChange={onChange} alpha={alpha} suggestions={suggestions} />
        </PopoverContent>
      </Popover>
    </div>
  );
}
