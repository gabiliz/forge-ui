import { activeOption, cssValue, SANS_FONT, type TokenDocument } from '@gabiliz/forge-shared';
import { Choices } from './choices.tsx';
import { STYLE } from './defaults.ts';

/** The built-in fonts, until `font-panel.tsx` replaces this file with the same props. */
export function FontPanel({
  document,
  onChange,
}: {
  document: TokenDocument;
  onChange: (values: Record<string, unknown>) => void;
}) {
  return (
    <Choices
      legend="Font"
      options={STYLE.font}
      getName={({ name }) => name}
      active={activeOption(document, STYLE.font)}
      onPick={({ values }) => onChange(values)}
      picture={({ values }) => (
        <span
          className="font-picture"
          style={{ fontFamily: cssValue({ type: 'fontFamily', value: values[SANS_FONT] }) }}
        >
          <span>Aa</span>
          <span>The quick fox</span>
        </span>
      )}
    />
  );
}
