import {
  activeOption,
  type StyleOption,
  type TokenChange,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import type { CSSProperties, ReactNode } from 'react';
import { Choices } from './choices.tsx';
import { STYLE } from './defaults.ts';
import { Group } from './group.tsx';
import type { ChangeOptions } from './use-draft.ts';

/** The variables an option sets, so a picture shows what that option would do. */
const optionStyle = ({ values }: StyleOption) =>
  Object.fromEntries(
    Object.entries(values).map(([id, value]) => [
      `--forge-${id.split('#')[1]?.replaceAll('.', '-')}`,
      value,
    ]),
  ) as CSSProperties;

const GROUPS: {
  title: string;
  hint: string;
  options: readonly StyleOption[];
  picture: ReactNode;
}[] = [
  {
    title: 'Corners',
    hint: 'Buttons, fields and cards.',
    options: STYLE.corners,
    picture: (
      <span className="shape-card">
        <span className="shape-field" />
        <span className="shape-button" />
      </span>
    ),
  },
  {
    title: 'Spacing',
    hint: 'The room inside and between things.',
    options: STYLE.spacing,
    picture: (
      <span className="shape-spacing">
        <span className="shape-line" />
        <span className="shape-line" />
        <span className="shape-button" />
      </span>
    ),
  },
  {
    title: 'Text size',
    hint: 'All text, in the same proportions.',
    options: STYLE.textSize,
    picture: (
      <span className="shape-text">
        <span>Title</span>
        <span>Text to read</span>
      </span>
    ),
  },
];

interface ShapeTabProps {
  document: TokenDocument;
  changes: TokenChange[];
  onChange: (values: Record<string, unknown>, options: ChangeOptions) => void;
  onReset: (ids: string[], label: string) => void;
}

export function ShapeTab({ document, changes, onChange, onReset }: ShapeTabProps) {
  return GROUPS.map(({ title, hint, options, picture }) => {
    const ids = new Set(options.flatMap(({ values }) => Object.keys(values)));
    const changed = changes.filter(({ id }) => ids.has(id)).map(({ id }) => id);
    const active = activeOption(document, options);
    const label = title.toLowerCase();
    return (
      <Group
        key={title}
        title={title}
        hint={active ? hint : `${hint} Now edited by hand, so none of these is in use.`}
        changed={changed.length > 0}
        onReset={() => onReset(changed, label)}
      >
        <Choices
          legend={title}
          compact
          options={options}
          getName={({ name }) => name}
          active={active}
          onPick={({ values }) => onChange(values, { label })}
          picture={(option) => (
            <span className="shape" style={optionStyle(option)}>
              {picture}
            </span>
          )}
        />
      </Group>
    );
  });
}
