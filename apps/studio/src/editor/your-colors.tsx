import {
  brandValues,
  type ColorRoles,
  colorName,
  listTokens,
  normalizeColor,
  type Palette,
  paletteValues,
  parseColor,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { type ReactNode, useState } from 'react';
import { ColorInput, type ColorSuggestion, SwatchButton } from './color-picker.tsx';
import { DEFAULTS } from './defaults.ts';
import type { ChangeOptions } from './use-draft.ts';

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

const isSolid = (color: string) => parseColor(color)?.a === 1;

interface YourColorsProps {
  document: TokenDocument;
  roles: ColorRoles;
  palette: Palette | null;
  onChange: (values: Record<string, unknown>, options: ChangeOptions) => void;
}

/** The main color and the tint: what they do, and how to change each one. */
export function YourColors({ document, roles, palette, onChange }: YourColorsProps) {
  const { main, tint } = roles;
  const setRoles = (
    { main: nextMain, tint: nextTint }: ColorRoles,
    label: string,
    key?: string,
  ) => {
    const next = { main: normalizeColor(nextMain), tint: nextTint && normalizeColor(nextTint) };
    onChange(
      next.tint === undefined
        ? brandValues(document, next.main)
        : paletteValues(document, DEFAULTS, { main: next.main, tint: next.tint }),
      {
        label,
        ...(key && { key }),
        // It keeps the exact tint, which the grays do not. Grays edited by hand come from no color.
        palette: {
          ...(palette ?? { name: '', mood: '', colors: [] }),
          roles: { main: next.main, tint: next.tint ?? null },
        },
      },
    );
  };
  const colors = [...new Set(palette?.colors)];
  return (
    <div className="roles">
      <Role
        label="Main color"
        hint="Buttons, links and the focus ring."
        value={main}
        scale={scale(document, 'brand')}
        suggestions={SUGGESTIONS}
        colors={colors}
        onChange={(color, key) => color && setRoles({ main: color, tint }, 'main color', key)}
      />
      <Role
        label="Tint of the grays"
        hint="A touch of color in backgrounds, borders and text."
        value={tint}
        scale={scale(document, 'gray')}
        colors={colors}
        optional
        onChange={(color, key) => setRoles({ main, tint: color }, 'tint', key)}
      />
    </div>
  );
}

const scale = (document: TokenDocument, name: string) =>
  listTokens(document)
    .filter(({ path }) => path.startsWith(`color.${name}.`))
    .map(({ id, value }) => ({ id, color: String(value) }));

function Role({
  label,
  hint,
  value,
  scale: shades,
  colors,
  suggestions,
  optional = false,
  onChange,
}: {
  label: string;
  hint: ReactNode;
  value: string | null | undefined;
  scale: { id: string; color: string }[];
  colors: readonly string[];
  suggestions?: ColorSuggestion[];
  /** Can be left without a color. */
  optional?: boolean;
  onChange: (color: string | null, key?: string) => void;
}) {
  // Text that is not a color yet. It is not a token value, so it does not go to the document.
  const [draft, setDraft] = useState<string | null>(null);
  const pick = (color: string | null) => {
    setDraft(null);
    onChange(color);
  };
  return (
    <div className="role">
      <ColorInput
        label={label}
        error={draft === null ? undefined : 'Use a solid color such as #2557d6 or tomato.'}
        value={draft ?? value ?? ''}
        suggestions={suggestions}
        onChange={(text) => {
          const usable = isSolid(text) || (optional && text === '');
          setDraft(usable ? null : text);
          if (usable) onChange(text || null, label);
        }}
      />
      <div className="brand-scale" aria-hidden="true">
        {shades.map(({ id, color }) => (
          <span key={id} style={{ backgroundColor: color }} />
        ))}
      </div>
      <p className="hint">
        {hint}
        {value === undefined && ' These grays were edited by hand. A tint replaces them.'}
      </p>
      {(colors.length > 0 || optional) && (
        <fieldset className="role-options">
          <legend className="visually-hidden">{label}: colors of the palette</legend>
          {colors.map((color) => (
            <SwatchButton
              key={color}
              label={`${colorName(color)} ${color}`}
              color={color}
              pressed={color === value}
              onClick={() => pick(color)}
            />
          ))}
          {optional && (
            <button
              type="button"
              className="toggle"
              aria-pressed={value === null}
              onClick={() => pick(null)}
            >
              No tint
            </button>
          )}
        </fieldset>
      )}
    </div>
  );
}
