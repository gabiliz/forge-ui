import { TextField } from '@gabiliz/forge-react/text-field';
import {
  type ContrastResult,
  listTokens,
  type ThemeName,
  type Token,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { useMemo } from 'react';
import { tokenLabel } from '../format.ts';
import { Select } from '../select.tsx';
import { ContrastTable } from './contrast-table.tsx';
import { TokenRow } from './fields.tsx';
import { Group } from './group.tsx';
import { THEME_OPTIONS } from './themes.ts';
import type { ChangeOptions } from './use-draft.ts';

const GROUPS: { name: string; has: (token: Token, theme: ThemeName) => boolean }[] = [
  { name: 'Theme colors', has: (token, theme) => token.file === `themes/${theme}.json` },
  { name: 'Palette', has: (token) => token.file === 'core/color.json' },
  { name: 'Typography', has: (token) => token.path.startsWith('font.') },
  { name: 'Spacing', has: (token) => token.path.startsWith('space.') },
  { name: 'Radius', has: (token) => token.path.startsWith('radius.') },
  { name: 'Shadows', has: (token) => token.path.startsWith('shadow.') },
];

/** What the tab shows. The editor keeps it, so a contrast problem can lead to its color. */
export interface AdvancedView {
  group: string;
  search: string;
}

interface AdvancedTabProps {
  document: TokenDocument;
  view: AdvancedView;
  onViewChange: (view: AdvancedView) => void;
  /** Also the theme of the preview, so an edit is always visible. */
  theme: ThemeName;
  onThemeChange: (theme: ThemeName) => void;
  changed: ReadonlySet<string>;
  errors: ReadonlyMap<string, string>;
  contrast: ContrastResult[];
  onChange: (values: Record<string, unknown>, options: ChangeOptions) => void;
  onReset: (ids: string[], label: string) => void;
}

export function AdvancedTab({
  document,
  view,
  onViewChange,
  theme,
  onThemeChange,
  changed,
  errors,
  contrast,
  onChange,
  onReset,
}: AdvancedTabProps) {
  const tokens = useMemo(() => listTokens(document), [document]);
  const palette = useMemo(() => tokens.filter((t) => t.file === 'core/color.json'), [tokens]);
  const search = view.search.trim().toLowerCase();
  const group = GROUPS.find(({ name }) => name === view.group);
  const shown = tokens.filter((token) =>
    search
      ? tokenLabel(token.path).includes(search) && GROUPS.some(({ has }) => has(token, theme))
      : group?.has(token, theme),
  );
  const changedIds = shown.filter(({ id }) => changed.has(id)).map(({ id }) => id);
  const title = search ? 'Search results' : view.group;
  return (
    <>
      <div className="advanced-tools">
        <Select
          label="Group"
          options={GROUPS.map(({ name }) => ({ value: name, label: name }))}
          value={view.group}
          onChange={(event) => onViewChange({ group: event.target.value, search: '' })}
        />
        <Select
          label="Preview theme"
          options={THEME_OPTIONS}
          value={theme}
          onChange={(event) => onThemeChange(event.target.value as ThemeName)}
        />
        <TextField
          type="search"
          label="Search all tokens"
          value={view.search}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => onViewChange({ ...view, search: event.target.value })}
        />
      </div>
      <Group
        title={title}
        changed={changedIds.length > 0}
        onReset={() => onReset(changedIds, title.toLowerCase())}
      >
        {shown.length === 0 && <p className="hint">No token has that in its name.</p>}
        <ul className="token-list">
          {shown.map((token) => (
            <TokenRow
              key={token.id}
              token={token}
              changed={changed.has(token.id)}
              error={errors.get(token.id)}
              palette={palette}
              onChange={(id, value) =>
                onChange({ [id]: value }, { label: tokenLabel(token.path), key: id })
              }
              onReset={(id) => onReset([id], tokenLabel(token.path))}
            />
          ))}
        </ul>
      </Group>
      <ContrastTable results={contrast} theme={theme} />
    </>
  );
}
