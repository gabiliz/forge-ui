import { Button } from '@gabiliz/forge-react/button';
import {
  brandValues,
  currentBrand,
  listTokens,
  parseColor,
  type TokenChange,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { useState } from 'react';
import { ColorInput, type ColorSuggestion } from './color-picker.tsx';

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

interface BrandPanelProps {
  document: TokenDocument;
  changes: TokenChange[];
  onChange: (values: Record<string, unknown>) => void;
  onReset: (ids: string[]) => void;
}

/** One color that sets the whole brand palette, and the steps that each theme uses. */
export function BrandPanel({ document, changes, onChange, onReset }: BrandPanelProps) {
  // Text that is not a color yet. It is not a token value, so it does not go to the document.
  const [draft, setDraft] = useState<string | null>(null);
  const brand = currentBrand(document);
  if (brand === null)
    return (
      <p className="muted">
        This set was created before brand colors existed. Create a new set to choose one.
      </p>
    );

  const ids = Object.keys(brandValues(document, parseColor(brand)?.a === 1 ? brand : '#000000'));
  const palette = listTokens(document).filter(({ path }) => path.startsWith('color.brand.'));
  return (
    <section aria-labelledby="brand-title" className="brand-panel">
      <h2 id="brand-title">Brand color</h2>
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
        Pick a color, or type a hex, rgb(), hsl() or a name such as tomato. It sets the brand
        palette and picks readable shades for buttons, links and focus rings in every theme.
      </p>
      {changes.some(({ id }) => ids.includes(id)) && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setDraft(null);
            onReset(ids);
          }}
        >
          Reset brand color
        </Button>
      )}
    </section>
  );
}
