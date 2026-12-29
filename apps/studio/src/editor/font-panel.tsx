import { Alert } from '@gabiliz/forge-react/alert';
import { Button } from '@gabiliz/forge-react/button';
import { TextField } from '@gabiliz/forge-react/text-field';
import {
  BUILT_IN_FONTS,
  builtInFont,
  checkFontName,
  FONT_FORMATS,
  type FontFormat,
  type FontStyle,
  fontOrigin,
  fontValues,
  fontWeights,
  guessFontStyle,
  isSameFont,
  parseGoogleFonts,
  readFontFile,
  SANS_FONT,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import {
  type DragEvent,
  type FormEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Select } from '../select.tsx';
import { isInstalled } from './font-detect.ts';
import { isReservedForStudio, PREVIEW_FONT } from './font-storage.ts';
import {
  addFile,
  addGoogle,
  createFace,
  type Fonts,
  loadGoogle,
  mainFont,
  rememberStyle,
  removeFont,
  SAMPLE_TEXT,
  useFonts,
} from './font-store.ts';
import { Group } from './group.tsx';
import './font-panel.css';

const STYLE_OPTIONS: { value: FontStyle; label: string }[] = [
  { value: 'sans', label: 'Sans (no little feet)' },
  { value: 'serif', label: 'Serif (with little feet)' },
  { value: 'mono', label: 'Mono (equal widths)' },
  { value: 'display', label: 'Display (for headlines)' },
];

/** A `font-family` list for an inline style. Every name in it has passed `checkFontName` or is ours. */
const familyList = (families: readonly string[]) =>
  families.map((name) => (name.includes(' ') ? `"${name}"` : name)).join(', ');

const cardFamily = (family: string) => familyList(builtInFont(family)?.families ?? [family]);

/** What went wrong, and where the person asked for it, so that it shows next to that. */
interface Failure {
  text: string;
  key: number;
  /** The link field, the notice about the font in use, or the name on an added card. */
  where: 'link' | 'notice' | (string & {});
}

export interface FontPanelProps {
  document: TokenDocument;
  /** If the panel is on screen. It stays mounted while hidden, so a font can finish loading. */
  active: boolean;
  /** If the font differs from the saved version. */
  changed: boolean;
  onChange: (values: Record<string, unknown>) => void;
  onReset: () => void;
}

/** The main font of a project: a ready one, one from Google Fonts, or a file of your own. */
export function FontPanel({ document, active, changed, onChange, onReset }: FontPanelProps) {
  const fonts = useFonts(document);
  const { family, fallback } = mainFont(document);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<Failure | null>(null);
  const [link, setLink] = useState('');
  /** The font whose notice asked Google again, so the notice stays while it loads. */
  const [retrying, setRetrying] = useState('');
  const [choices, setChoices] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const files = useRef<AddFontFileHandle>(null);
  const linkSection = useRef<HTMLDetailsElement>(null);
  const notices = useRef<HTMLDivElement>(null);
  const choiceList = useRef<HTMLFieldSetElement>(null);
  const failures = useRef(0);
  /** The latest thing the person asked for. A slow font must not replace a later choice. */
  const request = useRef(0);
  const group = useId();

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  /** The font this panel set last. Any other came from Undo, Redo, Reset or Discard. */
  const expected = useRef(family);
  useEffect(() => {
    if (family === expected.current) return;
    expected.current = family;
    // That is newer than what this panel was loading or said.
    request.current++;
    setBusy(false);
    setRetrying('');
    setError(null);
    setStatus('');
  }, [family]);

  const added = [...fonts.memos].filter(([name]) => !builtInFont(name));
  // The samples of the Google fonts added before. The person asked for each of them.
  const unloaded = added
    .filter(([name, memo]) => memo.source === 'google' && !fonts.google.has(name))
    .map(([name]) => name)
    .join('\n');
  useEffect(() => {
    // Not before the person comes to see them.
    if (!active) return;
    for (const name of unloaded.split('\n').filter(Boolean))
      void loadGoogle(name, fontWeights(document));
  }, [active, unloaded, document]);

  const styleOf = (name: string) => fonts.memos.get(name)?.style ?? guessFontStyle(name);

  const fail = (text: string, where: Failure['where']) => {
    setStatus('');
    setError({ text, where, key: ++failures.current });
    // It may have been closed while the font was loading.
    if (where === 'link' && linkSection.current) linkSection.current.open = true;
  };

  /** Call before removing what may hold the focus, such as a notice that no longer applies. */
  const keepFocus = () => {
    const active = window.document.activeElement;
    if (notices.current?.contains(active) || choiceList.current?.contains(active))
      title.current?.focus();
  };

  const apply = (name: string, style = styleOf(name), message = `The font is now ${name}.`) => {
    request.current++;
    setBusy(false);
    setError(null);
    keepFocus();
    const builtIn = builtInFont(name);
    expected.current = builtIn?.families[0] ?? name;
    onChange(builtIn ? { [SANS_FONT]: builtIn.families } : fontValues(name, style));
    setStatus(message);
  };

  const chooseGoogle = async (name: string, where: Failure['where']) => {
    setError(null);
    const builtIn = builtInFont(name);
    if (builtIn) {
      apply(
        name,
        undefined,
        `${builtIn.name} is one of the ready fonts, so Google was not contacted.`,
      );
      return;
    }
    const file = [...fonts.files.keys()].find((own) => isSameFont(own, name));
    if (file) {
      request.current++;
      fail(
        `You already have your own file called ${file}. Remove it to use the one from Google.`,
        where,
      );
      return;
    }
    const id = ++request.current;
    setBusy(true);
    setRetrying(where === 'notice' ? name : '');
    setStatus(`Loading ${name} from Google Fonts…`);
    const loaded = await loadGoogle(name, fontWeights(document));
    if (id !== request.current) return;
    setBusy(false);
    setRetrying('');
    if (!loaded) {
      fail(
        navigator.onLine
          ? `Could not load "${name}" from Google Fonts. Check the spelling and capital letters on fonts.google.com, and that the font has one of the weights this set uses (${fontWeights(document).join(', ')}). If that is right, your network or a blocker may be stopping Google.`
          : `You are offline, so "${name}" could not be loaded from Google Fonts.`,
        where,
      );
      return;
    }
    const style = styleOf(name);
    addGoogle(name, style);
    apply(name, style);
    if (where === 'link') setLink('');
    setChoices([]);
  };

  const submitLink = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const result = parseGoogleFonts(link);
    setChoices([]);
    setError(null);
    setStatus('');
    if (result.error !== null) {
      fail(result.error, 'link');
      return;
    }
    const [first, ...others] = result.value;
    if (others.length > 0) {
      setChoices(result.value);
      setStatus(`This link has ${result.value.length} fonts. Choose one below.`);
    } else if (first) void chooseGoogle(first, 'link');
  };

  const choose = (name: string) => {
    if (builtInFont(name)) apply(name);
    else if (fonts.files.has(name)) apply(name);
    else if (fonts.memos.get(name)?.source === 'google') void chooseGoogle(name, name);
    else files.current?.pick(name);
  };

  const remove = async (name: string) => {
    request.current++;
    setBusy(false);
    setError(null);
    // The button that was pressed is about to go away.
    title.current?.focus();
    await removeFont(name);
    setStatus(
      name === family
        ? `Removed ${name}. This set still names it, so the preview shows a similar font.`
        : `Removed ${name}.`,
    );
  };

  const changeStyle = (style: FontStyle) => {
    rememberStyle(family, style);
    onChange(fontValues(family, style));
  };

  const memo = fonts.memos.get(family);
  // `system` fonts are the ones every device has, such as the fallbacks of the tokens.
  const origin = fontOrigin(family).kind;
  const missing =
    fonts.restored &&
    family !== '' &&
    !fonts.files.has(family) &&
    memo?.source !== 'google' &&
    (memo ? !builtInFont(family) : origin === 'unknown') &&
    !isInstalled(family);
  const googleFailed =
    memo?.source === 'google' &&
    (fonts.google.get(family) === 'failed' ||
      (retrying === family && fonts.google.get(family) === 'loading'));
  const currentStyle: FontStyle =
    fallback.at(-1) === 'serif'
      ? 'serif'
      : fallback.at(-1) === 'monospace'
        ? 'mono'
        : memo?.style === 'display'
          ? 'display'
          : 'sans';
  const ready = BUILT_IN_FONTS.find(({ families }) => isSameFont(families[0] ?? '', family));
  const custom = !ready && (memo !== undefined || origin !== 'system');

  return (
    <Group title="Font" changed={changed} onReset={onReset} headingRef={title}>
      <div className="font-panel">
        <div className="font-current">
          <p>
            In use: <strong>{ready?.name ?? family}</strong>
          </p>
          <p
            className="font-specimen"
            aria-hidden="true"
            style={{ fontFamily: familyList([family, ...fallback]) }}
          >
            {SAMPLE_TEXT}
          </p>
          {custom && !checkFontName(family) && (
            <Select
              label="Looks like"
              options={STYLE_OPTIONS}
              value={currentStyle}
              onChange={(event) => changeStyle(event.target.value as FontStyle)}
            />
          )}
        </div>

        <div ref={notices} className="font-notices">
          {missing && (
            <Alert
              tone="warning"
              title={`This browser does not have ${family}`}
              action={
                checkFontName(family) ? undefined : (
                  <div className="font-actions">
                    <Button size="sm" variant="outline" onClick={() => files.current?.pick(family)}>
                      Add the font file
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void chooseGoogle(family, 'notice')}
                    >
                      Get it from Google Fonts
                    </Button>
                  </div>
                )
              }
            >
              This set uses it, but Token Studio has no copy of it here, so the preview may show
              another font.
            </Alert>
          )}
          {googleFailed && (
            <Alert
              tone="warning"
              title={`${family} did not load from Google Fonts`}
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void chooseGoogle(family, 'notice')}
                >
                  Try again
                </Button>
              }
            >
              The preview shows a similar font for now.
            </Alert>
          )}
          {error?.where === 'notice' && <FailureAlert key={error.key} text={error.text} />}
        </div>
        <p role="status" className="font-status">
          {status}
        </p>

        <fieldset className="font-list">
          <legend>Ready fonts</legend>
          {BUILT_IN_FONTS.map((font) => (
            <FontCard
              key={font.name}
              group={group}
              name={font.name}
              family={familyList(font.families)}
              checked={font === ready}
              onChoose={() => apply(font.name)}
            />
          ))}
        </fieldset>

        {added.length > 0 && (
          <fieldset className="font-list">
            <legend>Fonts you added</legend>
            {added.map(([name, { source }]) => {
              const file = source !== 'google';
              const absent = file && fonts.restored && !fonts.files.has(name);
              const loading = fonts.google.get(name) === 'loading';
              return (
                <FontCard
                  key={name}
                  group={group}
                  name={name}
                  family={cardFamily(name)}
                  checked={name === family}
                  onChoose={() => choose(name)}
                  failure={error?.where === name ? error : null}
                  note={
                    !file
                      ? loading
                        ? 'Google Fonts · loading…'
                        : fonts.google.get(name) === 'failed'
                          ? 'Google Fonts · did not load'
                          : 'Google Fonts'
                      : absent
                        ? 'Your file · not in this browser'
                        : 'Your file'
                  }
                >
                  {file && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Replace file of ${name}`}
                      onClick={() => files.current?.pick(name)}
                    >
                      Replace file
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${name}`}
                    onClick={() => void remove(name)}
                  >
                    Remove
                  </Button>
                </FontCard>
              );
            })}
          </fieldset>
        )}

        <details
          ref={linkSection}
          className="font-disclosure"
          onToggle={(event) => {
            if (event.currentTarget.open) return;
            // Closing puts away what was open there, so nothing is left unseen.
            setChoices([]);
            setError((current) => (current?.where === 'link' ? null : current));
          }}
        >
          <summary>
            <h3>Google Fonts</h3>
          </summary>
          <form className="font-section" onSubmit={submitLink} noValidate>
            <TextField
              label="Link or name of a font"
              description="Paste a link from fonts.google.com, or type a name such as Lora. When you load it, your browser contacts Google, which sees your IP address."
              error={
                error?.where === 'link' ? (
                  // Appears with its text, so it is read once, and stays as the field's description.
                  <span key={error.key} role="alert">
                    {error.text}
                  </span>
                ) : undefined
              }
              value={link}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                setLink(event.target.value);
                setError((current) => (current?.where === 'link' ? null : current));
              }}
            />
            <Button type="submit" variant="outline" loading={busy}>
              {busy ? 'Loading…' : 'Load font'}
            </Button>
            {choices.length > 0 && (
              <fieldset ref={choiceList} className="font-choices">
                <legend>Which font?</legend>
                {choices.map((name) => (
                  <Button
                    key={name}
                    size="sm"
                    variant="outline"
                    onClick={() => void chooseGoogle(name, 'link')}
                  >
                    Use {name}
                  </Button>
                ))}
              </fieldset>
            )}
          </form>
        </details>

        <AddFontFile
          ref={files}
          fonts={fonts}
          onAdded={(name, style, message) => apply(name, style, message)}
        />
      </div>
    </Group>
  );
}

function FontCard({
  group,
  name,
  family,
  checked,
  note,
  failure,
  onChoose,
  children,
}: {
  group: string;
  name: string;
  family: string;
  checked: boolean;
  note?: string;
  failure?: Failure | null;
  onChoose: () => void;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="font-card">
      <label>
        <input
          type="radio"
          name={group}
          checked={checked}
          onChange={onChoose}
          aria-labelledby={`${id}-name`}
          aria-describedby={note ? `${id}-note` : undefined}
        />
        <span id={`${id}-name`} className="font-name">
          {name}
        </span>
        <span className="font-sample" aria-hidden="true" style={{ fontFamily: family }}>
          {SAMPLE_TEXT}
        </span>
        {note && (
          <span id={`${id}-note`} className="font-note">
            {note}
          </span>
        )}
      </label>
      {failure && <FailureAlert key={failure.key} text={failure.text} />}
      {children && <div className="font-actions">{children}</div>}
    </div>
  );
}

function FailureAlert({ text }: { text: string }) {
  return (
    <Alert tone="danger" announce="assertive">
      {text}
    </Alert>
  );
}

const MAX_MEGABYTES = 5;
const ACCEPT = Object.keys(FONT_FORMATS)
  .map((extension) => `.${extension}`)
  .join(',');

interface AddFontFileHandle {
  /** Opens the file chooser, to give the font this name. */
  pick: (name: string) => void;
}

interface Pending {
  fileName: string;
  format: FontFormat;
  bytes: ArrayBuffer;
  face: FontFace;
}

function AddFontFile({
  ref,
  fonts,
  onAdded,
}: {
  ref: Ref<AddFontFileHandle>;
  fonts: Fonts;
  onAdded: (name: string, style: FontStyle, message: string) => void;
}) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string>();
  const [error, setError] = useState<{ text: string; key: number } | null>(null);
  const [warning, setWarning] = useState('');
  const [status, setStatus] = useState('');
  const [over, setOver] = useState(false);
  const section = useRef<HTMLDetailsElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  /** The name asked for when the chooser was opened from a font that exists. */
  const wanted = useRef('');
  const latest = useRef(0);
  const id = useId();

  useImperativeHandle(
    ref,
    () => ({
      pick: (family) => {
        wanted.current = family;
        // Open first: nothing in a closed section can take the focus.
        if (section.current) section.current.open = true;
        input.current?.focus();
        input.current?.click();
      },
    }),
    [],
  );

  // A chooser closed without a file must not leave its name for the next one. React has no prop for
  // this event of a file input.
  useEffect(() => {
    const element = input.current;
    const forget = () => {
      wanted.current = '';
    };
    element?.addEventListener('cancel', forget);
    return () => element?.removeEventListener('cancel', forget);
  }, []);

  // A file can finish loading, or fail, after the section was closed.
  useEffect(() => {
    if ((pending || error) && section.current) section.current.open = true;
  }, [pending, error]);

  useEffect(() => {
    if (!pending) return;
    if (section.current) section.current.open = true;
    document.fonts.add(pending.face);
    nameInput.current?.focus();
    return () => void document.fonts.delete(pending.face);
  }, [pending]);

  const read = async (file: File | undefined) => {
    if (!file) return;
    const turn = ++latest.current;
    const asked = wanted.current;
    wanted.current = '';
    setPending(null);
    setError(null);
    setNameError(undefined);
    setWarning('');
    setStatus('');
    const fail = (text: string) => {
      if (turn === latest.current) setError({ text, key: turn });
    };
    if (file.size > MAX_MEGABYTES * 1024 * 1024) {
      fail(`This file is over ${MAX_MEGABYTES} MB. A woff2 file of the same font is much smaller.`);
      return;
    }
    let bytes: ArrayBuffer;
    try {
      bytes = await file.arrayBuffer();
    } catch {
      fail('This file could not be read.');
      return;
    }
    const result = readFontFile(file.name, new Uint8Array(bytes.slice(0, 4)));
    if (result.error !== null) {
      fail(result.error);
      return;
    }
    try {
      const face = await createFace(PREVIEW_FONT, bytes);
      if (turn !== latest.current) return;
      setName(asked || result.value.name);
      setPending({ fileName: file.name, format: result.value.format, bytes, face });
    } catch {
      fail('Your browser cannot use this file. It may be damaged.');
    }
  };

  const checkName = (family: string) => {
    const problem = checkFontName(family);
    if (problem) return problem;
    const builtIn = builtInFont(family);
    if (builtIn) return `${builtIn.name} is one of the ready fonts. Use another name.`;
    if (isReservedForStudio(family))
      return `Token Studio uses ${family} for its own text. Use another name.`;
    const own = [...fonts.memos.keys()].find((name) => isSameFont(name, family));
    if (own && fonts.memos.get(own)?.source === 'google')
      return `${own} is already added from Google Fonts. Remove it first, or use another name.`;
    if (own && own !== family)
      return `You already have ${own}. Write it the same way to replace its file, or use another name.`;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!pending) return;
    const family = name.trim();
    const problem = checkName(family);
    setNameError(problem);
    if (problem) {
      nameInput.current?.focus();
      return;
    }
    const style = fonts.memos.get(family)?.style ?? guessFontStyle(family);
    try {
      const { kept } = await addFile(family, pending.format, pending.bytes, style);
      // The button that was pressed is about to go away.
      input.current?.focus();
      setPending(null);
      if (!kept)
        setWarning(
          'This browser could not keep the file. It works until you close or reload the page.',
        );
      onAdded(family, style, `Added ${family}. It is now the font.`);
    } catch {
      setError({ text: 'Your browser cannot use this file.', key: ++latest.current });
    }
  };

  const drag = (event: DragEvent) => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    setOver(true);
  };

  return (
    <div className="font-section">
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: opening for a dragged file is extra. The summary does it with the keyboard. */}
      <details
        ref={section}
        className="font-disclosure"
        onDragEnter={(event) => {
          if (event.dataTransfer.types.includes('Files')) event.currentTarget.open = true;
        }}
        onToggle={(event) => {
          if (event.currentTarget.open) return;
          // Closing puts away what was open there, so nothing is left unseen.
          if (pending) setStatus('The file was not added.');
          setPending(null);
          setError(null);
          setNameError(undefined);
        }}
      >
        <summary>
          <h3>Your own file</h3>
        </summary>
        <div className="font-section">
          {/* biome-ignore lint/a11y/noStaticElementInteractions: dropping is extra. The input inside does the same with the keyboard. */}
          {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the same. */}
          <div
            className="font-drop"
            data-over={over || undefined}
            onDragEnter={drag}
            onDragOver={drag}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setOver(false);
              void read(event.dataTransfer.files[0]);
            }}
          >
            <label htmlFor={`${id}-file`}>Choose a font file, or drop it here</label>
            <input
              ref={input}
              id={`${id}-file`}
              type="file"
              accept={ACCEPT}
              aria-describedby={`${id}-help`}
              onChange={(event) => {
                void read(event.target.files?.[0]);
                // So the same file can be chosen again.
                event.target.value = '';
              }}
            />
            <p id={`${id}-help`} className="font-note">
              woff2, woff, ttf or otf, up to {MAX_MEGABYTES} MB. The file stays in this browser and
              is never sent anywhere. On another device you need to add it again.
            </p>
          </div>
          {error && (
            <Alert key={error.key} tone="danger" announce="assertive">
              {error.text}
            </Alert>
          )}
          {pending && (
            <form className="font-pending" onSubmit={submit} noValidate>
              <p
                className="font-specimen"
                aria-hidden="true"
                style={{ fontFamily: `"${PREVIEW_FONT}", sans-serif` }}
              >
                {SAMPLE_TEXT}
              </p>
              <TextField
                ref={nameInput}
                label="Name of this font"
                description={`From ${pending.fileName}.`}
                error={nameError}
                value={name}
                autoComplete="off"
                onChange={(event) => {
                  setName(event.target.value);
                  setNameError(undefined);
                }}
              />
              <div className="font-actions">
                <Button type="submit">
                  {fonts.files.has(name.trim()) ? 'Replace and use' : 'Use this font'}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    input.current?.focus();
                    setPending(null);
                    setNameError(undefined);
                    setStatus('The file was not added.');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
      </details>
      {warning && (
        <Alert tone="warning" announce="polite">
          {warning}
        </Alert>
      )}
      <p role="status" className="font-status">
        {status}
      </p>
    </div>
  );
}
