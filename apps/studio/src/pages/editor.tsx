import { Button } from '@gabiliz/forge-react/button';
import { useToast } from '@gabiliz/forge-react/toast';
import {
  checkContrast,
  checkDocument,
  listTokens,
  THEME_NAMES,
  type ThemeName,
  type Token,
  type TokenSet,
} from '@gabiliz/forge-shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, queries } from '../api.ts';
import { ContrastPanel } from '../editor/contrast-panel.tsx';
import { ExportDialog } from '../editor/export-dialog.tsx';
import { TokenRow } from '../editor/fields.tsx';
import { Preview } from '../editor/preview.tsx';
import { SaveDialog } from '../editor/save-dialog.tsx';
import { StylePanel } from '../editor/style-panel.tsx';
import { useDraft } from '../editor/use-draft.ts';
import { Select } from '../select.tsx';
import { ErrorMessage, Loading } from './messages.tsx';
import { SetHeader } from './set-header.tsx';

const GROUPS: { name: string; has: (token: Token, theme: ThemeName) => boolean }[] = [
  { name: 'Theme colors', has: (token, theme) => token.file === `themes/${theme}.json` },
  { name: 'Palette', has: (token) => token.file === 'core/color.json' },
  { name: 'Typography', has: (token) => token.path.startsWith('font.') },
  { name: 'Spacing', has: (token) => token.path.startsWith('space.') },
  { name: 'Radius', has: (token) => token.path.startsWith('radius.') },
  { name: 'Shadows', has: (token) => token.path.startsWith('shadow.') },
];

const THEME_OPTIONS = THEME_NAMES.map((name) => ({ value: name, label: name }));

export function EditorPage() {
  const { id = '' } = useParams();
  const set = useQuery(queries.set(id));
  if (set.isPending) return <Loading />;
  if (set.isError) return <ErrorMessage error={set.error} />;
  // The key starts a new draft when the route changes from one set to another.
  return <Editor key={id} set={set.data} />;
}

function Editor({ set }: { set: TokenSet }) {
  const queryClient = useQueryClient();
  const { edits, document, changes, setValue, setValues, reset, discard, restore, removeSaved } =
    useDraft(set.id, set.version.document);
  const { toast, dismiss } = useToast();
  /** One at a time: with two, using the older one first would lose the newer edits. */
  const undoToast = useRef<number>(undefined);
  const content = useRef<HTMLDivElement>(null);
  // Undo only makes sense for the draft it came from: not after saving it, or on another page.
  const dismissUndo = useCallback(() => {
    if (undoToast.current !== undefined) dismiss(undoToast.current);
    undoToast.current = undefined;
  }, [dismiss]);
  useEffect(() => dismissUndo, [dismissUndo]);
  const [theme, setTheme] = useState<ThemeName>('light');
  const [groupName, setGroupName] = useState('Theme colors');
  const [status, setStatus] = useState<{ text: string; saved: boolean } | null>(null);

  const focusHeading = useCallback(() => {
    const heading = content.current?.querySelector('h1');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, []);
  // The dialog gives the focus back to its button, which is disabled when nothing is left to save.
  // This runs after that, and leaves alone the focus of someone who closed the dialog before.
  useEffect(() => {
    const active = window.document.activeElement;
    const lost = !active || active.matches('body, :disabled') || active.closest('[inert]');
    if (status?.saved && lost) focusHeading();
  }, [status, focusHeading]);

  const tokens = useMemo(() => listTokens(document), [document]);
  const palette = useMemo(() => tokens.filter((t) => t.file === 'core/color.json'), [tokens]);
  const errors = useMemo(
    () => new Map(checkDocument(document).map(({ id, message }) => [id, message])),
    [document],
  );
  const contrast = useMemo(() => checkContrast(document), [document]);
  const changed = new Set(changes.map((change) => change.id));
  const group = GROUPS.find(({ name }) => name === groupName);
  const valid = errors.size === 0 && contrast.every((result) => result.pass);

  const discardChanges = () => {
    // This button is about to go away. The heading next to it stays.
    focusHeading();
    dismissUndo();
    const discarded = discard();
    setStatus(null);
    const count = changes.length;
    undoToast.current = toast({
      title: count === 1 ? '1 change discarded.' : `${count} changes discarded.`,
      action: {
        label: 'Undo',
        onClick: () => {
          const kept = restore(discarded).length;
          if (kept === 0) return;
          toast({
            title:
              kept === 1
                ? 'Kept your newer edit to 1 token.'
                : `Kept your newer edits to ${kept} tokens.`,
            description: 'The other discarded changes are back.',
            duration: null,
          });
        },
      },
    });
  };

  return (
    <div className="editor-page" ref={content}>
      <title>{`${set.name} · Token Studio`}</title>
      <SetHeader id={set.id} name={set.name} view="edit">
        {changes.length > 0 && (
          <Button variant="outline" onClick={discardChanges}>
            Discard changes
          </Button>
        )}
        <ExportDialog document={document} disabled={!valid} />
        <SaveDialog
          disabled={!valid || changes.length === 0}
          changeCount={changes.length}
          save={async (message) => {
            const undo = undoToast.current;
            const version = await api.saveSet(set.id, {
              baseVersionId: set.version.id,
              message,
              document,
            });
            removeSaved(edits);
            // What was discarded while this ran can still come back.
            if (undo === undoToast.current) dismissUndo();
            return version;
          }}
          onSaved={(version) => {
            queryClient.setQueryData(queries.set(set.id).queryKey, { ...set, version });
            queryClient.invalidateQueries({ queryKey: queries.versions(set.id).queryKey });
            queryClient.invalidateQueries({ queryKey: queries.sets.queryKey, exact: true });
            setStatus({ text: `Version ${version.number} saved.`, saved: true });
          }}
          onStale={() => {
            queryClient.invalidateQueries({ queryKey: queries.set(set.id).queryKey });
            setStatus({
              text: 'A newer version was saved in the meantime. Your edits now apply on top of it. Review them and save again.',
              saved: false,
            });
          }}
        />
      </SetHeader>
      <p role="status" className="muted">
        {status?.text ?? `Editing version ${set.version.number}.`}{' '}
        {changes.length > 0 && `Unsaved changes: ${changes.length}.`}
        {status?.saved && changes.length === 0 && (
          <Link to={`/sets/${set.id}/history`}>Release it</Link>
        )}
        {errors.size > 0 && ` Invalid values: ${errors.size}.`}
      </p>

      <div className="editor">
        <div className="editor-tokens">
          <StylePanel
            document={document}
            changes={changes}
            onChange={setValues}
            onReset={(ids) => reset(...ids)}
          />
          <section aria-labelledby="tokens-title">
            <h2 id="tokens-title">Tokens</h2>
            <div className="row">
              <Select
                label="Group"
                options={GROUPS.map(({ name }) => ({ value: name, label: name }))}
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
              />
              <Select
                label="Preview theme"
                options={THEME_OPTIONS}
                value={theme}
                onChange={(event) => setTheme(event.target.value as ThemeName)}
              />
            </div>
            <ul className="token-list">
              {tokens
                .filter((token) => group?.has(token, theme))
                .map((token) => (
                  <TokenRow
                    key={token.id}
                    token={token}
                    changed={changed.has(token.id)}
                    error={errors.get(token.id)}
                    palette={palette}
                    onChange={setValue}
                    onReset={reset}
                  />
                ))}
            </ul>
          </section>
        </div>
        <Preview document={document} theme={theme} />
        <ContrastPanel results={contrast} theme={theme} />
      </div>
    </div>
  );
}
