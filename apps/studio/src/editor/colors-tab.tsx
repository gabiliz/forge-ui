import { Alert } from '@gabiliz/forge-react/alert';
import { Button } from '@gabiliz/forge-react/button';
import { Tab, TabList, TabPanel, Tabs } from '@gabiliz/forge-react/tabs';
import { Textarea } from '@gabiliz/forge-react/textarea';
import {
  activePalette,
  defaultPaletteValues,
  harmonies,
  PALETTES,
  type Palette,
  paletteName,
  paletteValues,
  parsePalette,
  suggestRoles,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { type FormEvent, useMemo, useRef, useState } from 'react';
import { Choices } from './choices.tsx';
import { DEFAULTS } from './defaults.ts';
import { Generator } from './generator.tsx';
import { Group } from './group.tsx';
import type { ChangeOptions } from './use-draft.ts';
import { currentRoles, isInUse, isOffered, YourColors } from './your-colors.tsx';

interface ColorsTabProps {
  document: TokenDocument;
  /** The palette chosen last, which has more colors than the two in use. */
  palette: Palette | null;
  changed: boolean;
  /** Changes tokens. `say` is read to screen readers. */
  onChange: (values: Record<string, unknown>, options: ChangeOptions, say?: string) => void;
  onReset: () => void;
  onOpenAdvanced: () => void;
}

export function ColorsTab({
  document,
  palette: chosen,
  changed,
  onChange,
  onReset,
  onOpenAdvanced,
}: ColorsTabProps) {
  const suggested = useMemo(() => activePalette(document, DEFAULTS, PALETTES), [document]);
  const chosenRoles = currentRoles(document, chosen);
  const offered = chosen && chosenRoles && isOffered(chosen, chosenRoles) ? chosen : null;
  const palette = offered ?? suggested ?? null;
  const roles = currentRoles(document, palette);

  const choose = (next: Palette, say?: string) =>
    onChange(
      paletteValues(document, DEFAULTS, next.roles),
      { label: next.name, palette: next },
      say,
    );

  if (!roles) {
    return (
      <Alert
        title="This set cannot use palettes"
        action={
          <Button variant="outline" size="sm" onClick={onOpenAdvanced}>
            Edit single colors
          </Button>
        }
      >
        It was created before brand colors existed. Create a new set to choose a palette.
      </Alert>
    );
  }

  return (
    <>
      <Group
        title="Your colors"
        hint={
          palette?.name
            ? `${isInUse(palette, roles, document) ? 'From' : 'Changed from'} ${palette.name}. Pick another of its colors for each use, or type your own.`
            : undefined
        }
        changed={changed}
        onReset={onReset}
      >
        <YourColors document={document} roles={roles} palette={palette} onChange={onChange} />
      </Group>

      <section aria-labelledby="palettes-title" className="group">
        <h2 id="palettes-title">Find a palette</h2>
        <p className="hint">
          Every choice shows in the preview right away. Nothing is saved until you save a version.
        </p>
        <Tabs defaultValue="suggested" className="ways">
          <TabList aria-label="Ways to find a palette">
            <Tab value="suggested">Suggested</Tab>
            <Tab value="generate">Generate</Tab>
            <Tab value="color">From a color</Tab>
            <Tab value="paste">Paste</Tab>
          </TabList>
          <TabPanel value="suggested">
            <PaletteChoices
              legend="Suggested palettes"
              palettes={PALETTES}
              active={suggested}
              onPick={choose}
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                onChange(
                  defaultPaletteValues(DEFAULTS),
                  { label: 'default colors', palette: null },
                  'Default colors in use.',
                )
              }
            >
              Use the default colors
            </Button>
          </TabPanel>
          {/* Kept, so the earlier results and the pasted text are there after a look at another tab. */}
          <TabPanel value="generate" keepMounted>
            <Generator
              inUse={palette && isInUse(palette, roles, document) ? palette : null}
              roles={roles}
              onUse={choose}
            />
          </TabPanel>
          <TabPanel value="color">
            <FromColor document={document} main={roles.main} onPick={choose} />
          </TabPanel>
          <TabPanel value="paste" keepMounted>
            <Paste onUse={choose} />
          </TabPanel>
        </Tabs>
      </section>

      <p className="hint">
        Need to change one exact color?{' '}
        <button type="button" className="link" onClick={onOpenAdvanced}>
          See every color
        </button>
      </p>
    </>
  );
}

function PaletteChoices({
  legend,
  palettes,
  active,
  onPick,
}: {
  legend: string;
  palettes: readonly Palette[];
  active: Palette | undefined;
  onPick: (palette: Palette) => void;
}) {
  return (
    <Choices
      legend={legend}
      options={palettes}
      getName={({ name }) => name}
      detail={({ mood }) => mood}
      active={active}
      onPick={onPick}
      picture={({ colors, roles }) => (
        <span className="strip">
          {colors.map((color) => (
            <span
              key={color}
              data-main={color === roles.main || undefined}
              style={{ backgroundColor: color }}
            />
          ))}
        </span>
      )}
    />
  );
}

function FromColor({
  document,
  main,
  onPick,
}: {
  document: TokenDocument;
  main: string;
  onPick: (palette: Palette) => void;
}) {
  const palettes = useMemo(() => harmonies(main), [main]);
  const active = useMemo(() => activePalette(document, DEFAULTS, palettes), [document, palettes]);
  return (
    <>
      <p className="hint">
        Built around your main color, {main}. Change it above to see other palettes.
      </p>
      <PaletteChoices
        legend="Palettes from your main color"
        palettes={palettes}
        active={active}
        onPick={onPick}
      />
    </>
  );
}

function Paste({ onUse }: { onUse: (palette: Palette, say: string) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const { value: colors, error: problem } = parsePalette(text);
    setError(problem);
    if (!colors) {
      field.current?.focus();
      return;
    }
    onUse(
      { name: paletteName(colors), mood: 'Pasted', colors, roles: suggestRoles(colors) },
      `${colors.length} colors found and in use.`,
    );
  };
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <Textarea
        ref={field}
        label="Your palette"
        description="A Coolors link, or hex colors such as #f3e0ec, #ca9ce1."
        error={error}
        value={text}
        spellCheck={false}
        onChange={(event) => {
          setText(event.target.value);
          setError(null);
        }}
      />
      <div className="row">
        <Button type="submit">Use these colors</Button>
      </div>
    </form>
  );
}
