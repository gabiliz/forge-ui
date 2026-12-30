import { Badge } from '@gabiliz/forge-react/badge';
import { Button } from '@gabiliz/forge-react/button';
import {
  type ColorRoles,
  colorName,
  generatePalette,
  PALETTE_MOODS,
  type Palette,
  type PaletteMood,
  paletteToText,
} from '@gabiliz/forge-shared';
import { useMemo, useRef, useState } from 'react';
import { Select } from '../select.tsx';
import { LockIcon } from './icons.tsx';

/** What `generatePalette` needs to give the same result again, for going back. */
interface Result {
  seed: number;
  mood: PaletteMood;
  locked: (string | null)[];
  /** Positions that stay in the next result. */
  keep: boolean[];
}

const POSITIONS = [0, 1, 2, 3, 4];
const MOODS = PALETTE_MOODS.map((value) => ({
  value,
  label: value.charAt(0).toUpperCase() + value.slice(1),
}));

const paletteOf = ({ seed, mood, locked }: Result) => generatePalette(seed, { mood, locked });
const describe = ({ name, mood, colors }: Palette) =>
  `${name}. ${mood}. ${colors.map(colorName).join(', ')}.`;

interface GeneratorProps {
  /** The palette chosen last, here or in another tab. */
  inUse: Palette | null;
  roles: ColorRoles;
  onUse: (palette: Palette, say: string) => void;
}

export function Generator({ inUse, roles, onUse }: GeneratorProps) {
  const [mood, setMood] = useState<PaletteMood>('any');
  const [results, setResults] = useState<Result[]>([]);
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const result = results[index];
  const palette = useMemo(() => result && paletteOf(result), [result]);
  const active = palette !== undefined && inUse?.colors.join() === palette.colors.join();
  const allLocked = result?.keep.every(Boolean) ?? false;

  const show = (next: Result, position: number) => {
    setIndex(position);
    setCopied('');
    const shown = paletteOf(next);
    onUse(shown, describe(shown));
  };
  const generate = () => {
    if (allLocked) return;
    const next: Result = {
      seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? 0,
      mood,
      locked: POSITIONS.map((i) => (result?.keep[i] ? (palette?.colors[i] ?? null) : null)),
      keep: result?.keep ?? POSITIONS.map(() => false),
    };
    // A new result after going back replaces the ones that were ahead, as in a browser.
    const kept = [...results.slice(0, index + 1), next];
    setResults(kept);
    show(next, kept.length - 1);
  };
  const go = (step: number) => {
    const next = results[index + step];
    if (next) show(next, index + step);
  };
  const toggleLock = (position: number) =>
    setResults((current) =>
      current.map((entry, i) =>
        i === index
          ? { ...entry, keep: entry.keep.map((keep, p) => (p === position ? !keep : keep)) }
          : entry,
      ),
    );
  const copy = async (text: string, done: string) => {
    // The same text twice in a row would not be read again.
    setCopied('');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(done);
    } catch {
      setCopied('The browser blocked the copy.');
    }
  };

  return (
    <div className="generator">
      <div className="row">
        {/* It keeps the focus, so Space gives one palette after another. */}
        <Button size="lg" aria-disabled={allLocked || undefined} onClick={generate}>
          Generate
        </Button>
        <Button
          variant="outline"
          aria-label="Back to the previous palette"
          aria-disabled={index === 0 || undefined}
          onClick={() => go(-1)}
        >
          Back
        </Button>
        <Button
          variant="outline"
          aria-label="Forward to the next palette"
          aria-disabled={index >= results.length - 1 || undefined}
          onClick={() => go(1)}
        >
          Forward
        </Button>
        <Select
          label="Mood"
          options={MOODS}
          value={mood}
          onChange={(event) => setMood(event.target.value as PaletteMood)}
        />
      </div>
      <p className="hint">
        {allLocked
          ? 'Every color is locked. Unlock one to get new ones.'
          : 'Press Space for another one. Lock the colors you want to keep.'}
      </p>

      {palette && result && (
        <>
          <div className="group-head">
            <h3 ref={heading} tabIndex={-1}>
              {palette.name}
            </h3>
            {active ? (
              <Badge tone="success">In the preview</Badge>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  // This button is about to go away.
                  heading.current?.focus();
                  show(result, index);
                }}
              >
                Use this palette
              </Button>
            )}
          </div>
          <ul className="generated">
            {palette.colors.map((color, i) => {
              const name = colorName(color);
              const locked = result.keep[i] ?? false;
              const { main, tint } = active ? roles : palette.roles;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: a color keeps its place, and two can be equal.
                <li key={i}>
                  <span
                    className="generated-color"
                    aria-hidden="true"
                    style={{ backgroundColor: color }}
                  />
                  <span className="generated-text">
                    <strong>{name}</strong>
                    <code>{color}</code>
                    <span className="generated-role">
                      {color === main ? 'Main color' : color === tint ? 'Tint' : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="toggle"
                    aria-pressed={locked}
                    aria-label={`Lock ${name} ${color}`}
                    onClick={() => toggleLock(i)}
                  >
                    <LockIcon open={!locked} />
                    <span aria-hidden="true">{locked ? 'Locked' : 'Lock'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="row">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copy(paletteToText(palette.colors).hex, 'List copied.')}
            >
              Copy as a list
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copy(paletteToText(palette.colors).link, 'Coolors link copied.')}
            >
              Copy Coolors link
            </Button>
            <span role="status" className="hint">
              {copied}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
