import { Button } from '@gabiliz/forge-react/button';
import {
  activeOption,
  brandValues,
  currentBrand,
  listTokens,
  parseColor,
  SANS_FONT,
  type StyleOption,
  type TokenChange,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { type CSSProperties, type ReactNode, useId, useRef, useState } from 'react';
import { ColorInput, type ColorSuggestion } from './color-picker.tsx';
import { STYLE } from './defaults.ts';

const SUGGESTIONS: ColorSuggestion[] = [
  { name: 'Red', color: '#dc2626' },
  { name: 'Orange', color: '#ea580c' },
  { name: 'Gold', color: '#e5ae00' },
  { name: 'Green', color: '#15803d' },
  { name: 'Teal', color: '#0f766e' },
  { name: 'Sky', color: '#0369a1' },
  { name: 'Blue', color: '#2557d6' },
  { name: 'Violet', color: '#7c3aed' },
  { name: 'Pink', color: '#db2777' },
  { name: 'Black', color: '#171717' },
];

interface StylePanelProps {
  document: TokenDocument;
  changes: TokenChange[];
  onChange: (values: Record<string, unknown>) => void;
  onReset: (ids: string[]) => void;
}

/** The look of a project in a few choices. Each one sets a group of tokens, which stay editable below. */
export function StylePanel({ document, changes, onChange, onReset }: StylePanelProps) {
  const brand = currentBrand(document);
  const groups = Object.values(STYLE).flat();
  const ids = new Set([
    ...(brand === null ? [] : Object.keys(brandValues(document, '#000000'))),
    ...groups.flatMap(({ values }) => Object.keys(values)),
  ]);
  const changed = changes.filter(({ id }) => ids.has(id)).map(({ id }) => id);
  const picker = { document, onChange };
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <section aria-labelledby="style-title" className="style-panel">
      <h2 id="style-title" ref={title} tabIndex={-1}>
        Project style
      </h2>
      {brand === null ? (
        <p className="muted">
          This set was created before brand colors existed. Create a new set to choose one.
        </p>
      ) : (
        <BrandField brand={brand} {...picker} />
      )}
      <OptionPicker
        {...picker}
        legend="Corners"
        options={STYLE.corners}
        sample={({ values }) => (
          <span
            className="corner-sample"
            style={{ borderStartStartRadius: String(values['core/dimension.json#radius.lg']) }}
          />
        )}
      />
      <OptionPicker
        {...picker}
        legend="Font"
        options={STYLE.font}
        optionStyle={({ values }) => ({ fontFamily: (values[SANS_FONT] as string[]).join(', ') })}
      />
      <OptionPicker {...picker} legend="Spacing" options={STYLE.spacing} />
      <OptionPicker {...picker} legend="Text size" options={STYLE.textSize} />
      {changed.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            // This button is about to go away, so the focus moves to the start of its panel.
            title.current?.focus();
            onReset(changed);
          }}
        >
          Reset style
        </Button>
      )}
    </section>
  );
}

type FieldProps = Pick<StylePanelProps, 'document' | 'onChange'>;

function BrandField({ document, brand, onChange }: FieldProps & { brand: string }) {
  // Text that is not a color yet. It is not a token value, so it does not go to the document.
  const [draft, setDraft] = useState<string | null>(null);
  const palette = listTokens(document).filter(({ path }) => path.startsWith('color.brand.'));
  return (
    <div className="brand-field">
      <ColorInput
        label="Main color"
        error={draft === null ? undefined : 'Use a solid color such as #2557d6 or tomato.'}
        value={draft ?? brand}
        suggestions={SUGGESTIONS}
        onChange={(value) => {
          const solid = parseColor(value)?.a === 1;
          setDraft(solid ? null : value);
          if (solid) onChange(brandValues(document, value));
        }}
      />
      <div className="brand-scale" aria-hidden="true">
        {palette.map(({ id, value }) => (
          <span key={id} style={{ backgroundColor: String(value) }} />
        ))}
      </div>
      <p className="muted">
        Pick a color, or type a hex, rgb(), hsl() or a name such as tomato. Every theme gets shades
        that are readable.
      </p>
    </div>
  );
}

function OptionPicker({
  document,
  onChange,
  legend,
  options,
  sample,
  optionStyle,
}: FieldProps & {
  legend: string;
  options: readonly StyleOption[];
  sample?: (option: StyleOption) => ReactNode;
  optionStyle?: (option: StyleOption) => CSSProperties;
}) {
  const name = useId();
  const active = activeOption(document, options);
  return (
    <fieldset className="options">
      <legend>
        {legend}
        {!active && <span className="muted"> (custom)</span>}
      </legend>
      {options.map((option) => (
        <label key={option.name} className="option" style={optionStyle?.(option)}>
          <input
            type="radio"
            name={name}
            checked={option === active}
            onChange={() => onChange(option.values)}
          />
          {sample?.(option)}
          {option.name}
        </label>
      ))}
    </fieldset>
  );
}
