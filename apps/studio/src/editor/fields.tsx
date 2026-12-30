import { Button } from '@gabiliz/forge-react/button';
import { Combobox, type ComboboxItem } from '@gabiliz/forge-react/combobox';
import { Popover, PopoverContent, PopoverTrigger } from '@gabiliz/forge-react/popover';
import { TextField } from '@gabiliz/forge-react/text-field';
import type { Token } from '@gabiliz/forge-shared';
import { useRef, useState } from 'react';
import { tokenLabel } from '../format.ts';
import { ColorInput, SwatchButton } from './color-picker.tsx';

interface FieldProps {
  token: Token;
  label: string;
  error: string | undefined;
  onChange: (value: unknown) => void;
}

/**
 * A text field for a value that is not text. It keeps what was typed ("4." or "Inter,") while the
 * parsed value goes to the document, and shows the document's value again if that changes elsewhere.
 */
function ParsedField({
  value,
  format,
  parse,
  onChange,
  label,
  error,
}: {
  value: unknown;
  format: (value: unknown) => string;
  parse: (text: string) => unknown;
  onChange: (value: unknown) => void;
  label: string;
  error?: string | undefined;
}) {
  const [text, setText] = useState(() => format(value));
  const shown = JSON.stringify(parse(text)) === JSON.stringify(value) ? text : format(value);
  return (
    <TextField
      label={label}
      error={error}
      value={shown}
      spellCheck={false}
      autoComplete="off"
      onChange={(event) => {
        setText(event.target.value);
        onChange(parse(event.target.value));
      }}
    />
  );
}

const asText = (value: unknown) => String(value ?? '');

function ColorField({ token, label, error, onChange }: FieldProps) {
  return (
    <ColorInput
      label={label}
      error={error}
      value={asText(token.value)}
      onChange={onChange}
      alpha={token.path.startsWith('color.alpha.')}
    />
  );
}

export function Swatch({ color }: { color: string | undefined }) {
  return <span className="swatch" aria-hidden="true" style={{ backgroundColor: color }} />;
}

const SHADOW_PARTS = [
  ['offsetX', 'offset x'],
  ['offsetY', 'offset y'],
  ['blur', 'blur'],
  ['spread', 'spread'],
] as const;

function ShadowField({ token, label, error, onChange }: FieldProps) {
  const value = token.value as Record<string, string>;
  return (
    <fieldset className="shadow-field">
      <legend>{label}</legend>
      <div>
        {SHADOW_PARTS.map(([key, name]) => (
          <TextField
            key={key}
            label={name}
            value={value[key] ?? ''}
            aria-invalid={error ? true : undefined}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => onChange({ ...value, [key]: event.target.value.trim() })}
          />
        ))}
        <ColorInput
          label="color"
          value={value.color ?? ''}
          invalid={Boolean(error)}
          onChange={(color) => onChange({ ...value, color })}
          alpha
        />
      </div>
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}

function ValueField(props: FieldProps) {
  const { token, label, error, onChange } = props;
  const shared = { value: token.value, label, error, onChange };
  switch (token.type) {
    case 'color':
      return <ColorField {...props} />;
    case 'shadow':
      return <ShadowField {...props} />;
    case 'fontFamily':
      return (
        <ParsedField
          {...shared}
          format={(value) => (Array.isArray(value) ? value.join(', ') : '')}
          parse={(text) =>
            text
              .split(',')
              .map((name) => name.trim())
              .filter(Boolean)
          }
        />
      );
    case 'fontWeight':
    case 'number':
      return (
        <ParsedField
          {...shared}
          format={asText}
          // Text that is not a number stays text, so validation can point at it.
          parse={(text) => (text.trim() === '' || Number.isNaN(Number(text)) ? text : Number(text))}
        />
      );
    default:
      return <ParsedField {...shared} format={asText} parse={(text) => text.trim()} />;
  }
}

interface TokenRowProps {
  token: Token;
  changed: boolean;
  error: string | undefined;
  /** Palette colors, for tokens that point to one. */
  palette: readonly Token[];
  onChange: (id: string, value: unknown) => void;
  onReset: (id: string) => void;
}

export function TokenRow({ token, changed, error, palette, onChange, onReset }: TokenRowProps) {
  const label = tokenLabel(token.path);
  const change = (value: unknown) => onChange(token.id, value);
  const row = useRef<HTMLLIElement>(null);
  return (
    <li className="token-row" ref={row} data-token={token.id}>
      {token.file.startsWith('themes/') ? (
        <PaletteField
          token={token}
          label={label}
          error={error}
          palette={palette}
          onChange={change}
        />
      ) : (
        <ValueField token={token} label={label} error={error} onChange={change} />
      )}
      {changed && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Reset ${label}`}
          onClick={() => {
            // This button is about to go away, so the focus moves to the field it reset.
            row.current?.querySelector('input')?.focus();
            onReset(token.id);
          }}
        >
          Reset
        </Button>
      )}
    </li>
  );
}

function PaletteField({
  token,
  label,
  error,
  palette,
  onChange,
}: FieldProps & { palette: readonly Token[] }) {
  const items: ComboboxItem[] = palette.map(({ path, value }) => ({
    value: `{${path}}`,
    label: `${tokenLabel(path)} ${value}`,
  }));
  const [open, setOpen] = useState(false);
  const target = palette.find(({ path }) => `{${path}}` === token.value);
  const rampOf = (path: string) => path.split('.')[1] ?? '';
  const ramps = [...new Set(palette.map(({ path }) => rampOf(path)))];
  return (
    <div className="color-field">
      <Popover open={open} onOpenChange={setOpen}>
        <Combobox
          label={label}
          error={error}
          items={items}
          value={typeof token.value === 'string' ? token.value : null}
          onValueChange={onChange}
        />
        <PopoverTrigger
          variant="outline"
          className="color-trigger"
          aria-label={`Pick ${label} from the palette`}
          style={{ backgroundColor: target ? asText(target.value) : undefined }}
        />
        <PopoverContent aria-label={`Palette for ${label}`} className="palette">
          {ramps.map((name) => (
            <fieldset key={name} className="swatches">
              <legend>{name}</legend>
              {palette
                .filter(({ path }) => rampOf(path) === name)
                .map(({ id, path, value }) => (
                  <SwatchButton
                    key={id}
                    label={`${tokenLabel(path)} ${value}`}
                    color={asText(value)}
                    pressed={path === target?.path}
                    onClick={() => {
                      onChange(`{${path}}`);
                      setOpen(false);
                    }}
                  />
                ))}
            </fieldset>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );
}
