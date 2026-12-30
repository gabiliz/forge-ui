import { Button } from '@gabiliz/forge-react/button';
import { Tab, TabList, TabPanel, Tabs } from '@gabiliz/forge-react/tabs';
import { useTheme } from '@gabiliz/forge-react/theme';
import { useToast } from '@gabiliz/forge-react/toast';
import {
  type ContrastResult,
  checkContrast,
  checkDocument,
  listTokens,
  type ThemeName,
  type TokenSet,
} from '@gabiliz/forge-shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useParams } from 'react-router';
import { api, queries } from '../api.ts';
import { AdvancedTab, type AdvancedView } from '../editor/advanced-tab.tsx';
import { ColorsTab } from '../editor/colors-tab.tsx';
import { ContrastProblems, findProblems, problemCount } from '../editor/contrast-problems.tsx';
import { ExportDialog } from '../editor/export-dialog.tsx';
import { FontPanel } from '../editor/font-panel.tsx';
import { CheckIcon, RedoIcon, UndoIcon, WarningIcon } from '../editor/icons.tsx';
import { Preview } from '../editor/preview.tsx';
import { SaveDialog } from '../editor/save-dialog.tsx';
import { ShapeTab } from '../editor/shape-tab.tsx';
import { type ChangeOptions, type Edits, useDraft } from '../editor/use-draft.ts';
import { ErrorMessage, Loading } from './messages.tsx';
import { SetHeader } from './set-header.tsx';

type TabName = 'colors' | 'font' | 'shape' | 'advanced';

const isColor = (id: string) => id.startsWith('core/color.json#') || id.startsWith('themes/');
const isFont = (id: string) => id.includes('#font.family.');
const isShape = (id: string) => /#(radius|space|font\.size)\./.test(id);

const TABS: { value: TabName; label: string; has: (id: string) => boolean }[] = [
  { value: 'colors', label: 'Colors', has: isColor },
  { value: 'font', label: 'Font', has: isFont },
  { value: 'shape', label: 'Shape', has: isShape },
  { value: 'advanced', label: 'Advanced', has: () => false },
];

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
  const draft = useDraft(set.id, set.version.document);
  const { edits, palette, savedPalette, document, changes, reset, discard, restore, removeSaved } =
    draft;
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
  const { resolvedTheme } = useTheme();
  /** Null until the person chooses one for the preview, which then stays. */
  const [chosenTheme, setTheme] = useState<ThemeName | null>(null);
  const theme = chosenTheme ?? resolvedTheme;
  const [tab, setTab] = useState<TabName>('colors');
  const [advanced, setAdvanced] = useState<AdvancedView>({ group: 'Theme colors', search: '' });
  const [showProblems, setShowProblems] = useState(false);
  /** Narrow screens have room for the controls or the preview, one at a time. */
  const [showPreview, setShowPreview] = useState(false);
  const controlsScroll = useRef(0);
  const problemsHeading = useRef<HTMLHeadingElement>(null);
  /** Counts the requests to see the problems, because each one moves the focus there. */
  const [problemsRequest, setProblemsRequest] = useState(0);
  /** A token whose field gets the focus after the next render. */
  const [target, setTarget] = useState<{ id: string } | null>(null);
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

  const errors = useMemo(
    () => new Map(checkDocument(document).map(({ id, message }) => [id, message])),
    [document],
  );
  const contrast = useMemo(() => checkContrast(document), [document]);
  const problems = useMemo(() => findProblems(contrast), [contrast]);
  const changedIds = changes.map(({ id }) => id);
  const valid = errors.size === 0 && problems.length === 0;

  // One live region for everything that happens to the tokens. A change and what it does to the
  // contrast come as one message, so nothing is read twice or cut off.
  const [announcement, setAnnouncement] = useState('');
  const pending = useRef('');
  const problemsBefore = useRef(problems.length);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `edits` runs this after each change, even one that leaves every token as it was.
  useEffect(() => {
    const messages = [pending.current];
    if (problems.length !== problemsBefore.current)
      messages.push(
        problems.length === 0 ? 'Contrast is good.' : `${problemCount(problems.length)}.`,
      );
    pending.current = '';
    problemsBefore.current = problems.length;
    const text = messages.filter(Boolean).join(' ');
    // The same text twice in a row is not a change, so it would not be read.
    if (text) setAnnouncement((before) => (before === text ? `${text}\u00a0` : text));
  }, [edits, problems.length]);

  const change = (values: Edits, options: ChangeOptions, say = '') => {
    pending.current = say;
    draft.setValues(values, options);
  };
  const undo = () => {
    if (!draft.undoLabel) return;
    pending.current = `Undid ${draft.undoLabel}.`;
    draft.undo();
  };
  const redo = () => {
    if (!draft.redoLabel) return;
    pending.current = `Redid ${draft.redoLabel}.`;
    draft.redo();
  };

  useEffect(() => {
    if (target)
      content.current
        ?.querySelector<HTMLElement>(`[data-token="${CSS.escape(target.id)}"] input`)
        ?.focus();
  }, [target]);
  const showToken = (id: string) => {
    const token = listTokens(document).find((other) => other.id === id);
    if (!token) return;
    const themeOf = token.file.match(/^themes\/(.+)\.json$/)?.[1];
    if (themeOf) setTheme(themeOf as ThemeName);
    setAdvanced(
      themeOf || token.file === 'core/color.json'
        ? { group: themeOf ? 'Theme colors' : 'Palette', search: '' }
        : { group: 'Typography', search: token.path },
    );
    setTab('advanced');
    setShowPreview(false);
    setTarget({ id });
  };
  /** The palette color behind the text or border, because the palette is what has to change. */
  const showColor = ({ theme: name, foreground }: ContrastResult) => {
    const tokens = listTokens(document);
    const role = tokens.find(({ id }) => id === `themes/${name}.json#color.${foreground}`);
    const color = tokens.find(({ path }) => role?.value === `{${path}}`);
    setTheme(name);
    showToken(color?.id ?? role?.id ?? '');
  };

  const focusTabs = () =>
    content.current
      ?.querySelector<HTMLElement>('.editor-tabs > [role="tablist"] [aria-selected="true"]')
      ?.focus();
  const togglePreview = () => {
    const { scrollY } = window;
    // At once, because the page has to have its new height before it can scroll.
    flushSync(() => setShowPreview(!showPreview));
    if (showPreview) {
      window.scrollTo({ top: controlsScroll.current, behavior: 'instant' });
      return;
    }
    controlsScroll.current = scrollY;
    // The toolbar stays above the preview, wherever the controls were.
    content.current?.querySelector('.preview-pane')?.scrollIntoView({ block: 'start' });
  };
  /**
   * Shows the contrast problems and moves the focus to their heading. A dialog can call this as it
   * closes: the effect below runs after the dialog gives the focus back to its button.
   */
  const openProblems = () => {
    setShowPreview(false);
    setShowProblems(true);
    setProblemsRequest((count) => count + 1);
    // The preview shows a theme that has one of the problems.
    const themes = problems.map(({ worst }) => worst.theme);
    if (themes[0] && !themes.includes(theme)) setTheme(themes[0]);
  };
  useEffect(() => {
    if (problemsRequest > 0) problemsHeading.current?.focus();
  }, [problemsRequest]);

  const firstError = errors.keys().next().value;
  const reasonId = valid ? undefined : 'save-reason';

  const discardChanges = () => {
    // This button is about to go away. The heading next to it stays.
    focusHeading();
    dismissUndo();
    const discarded = discard();
    setStatus(null);
    undoToast.current = toast({
      title: 'Changes discarded.',
      action: {
        label: 'Undo',
        onClick: () => {
          const kept = restore(discarded).length;
          if (kept === 0) return;
          toast({
            title: 'Your newer edits were kept.',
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
        <p className="muted">
          <span role="status">{status?.text ?? `Editing version ${set.version.number}.`}</span>{' '}
          {changes.length > 0 && 'Unsaved changes'}
          {status?.saved && changes.length === 0 && (
            <Link to={`/sets/${set.id}/history`}>See what changed</Link>
          )}
        </p>
      </SetHeader>

      <div className="toolbar">
        <div className="toolbar-state">
          <Button
            variant="ghost"
            className="icon-button"
            aria-label={draft.undoLabel ? `Undo ${draft.undoLabel}` : 'Undo'}
            title="Undo"
            aria-disabled={!draft.undoLabel || undefined}
            onClick={undo}
          >
            <UndoIcon />
          </Button>
          <Button
            variant="ghost"
            className="icon-button"
            aria-label={draft.redoLabel ? `Redo ${draft.redoLabel}` : 'Redo'}
            title="Redo"
            aria-disabled={!draft.redoLabel || undefined}
            onClick={redo}
          >
            <RedoIcon />
          </Button>
          <div className="contrast-status" id="save-reason" data-ok={valid}>
            {firstError !== undefined ? (
              <button type="button" className="status-button" onClick={() => showToken(firstError)}>
                <WarningIcon />
                <span>
                  {errors.size === 1
                    ? '1 value is not valid'
                    : `${errors.size} values are not valid`}
                  <span className="wide-only">. Correct it to save.</span>
                </span>
              </button>
            ) : problems.length > 0 ? (
              <button
                type="button"
                className="status-button"
                aria-expanded={showProblems}
                aria-controls={showProblems ? 'contrast-problems' : undefined}
                onClick={() => (showProblems ? setShowProblems(false) : openProblems())}
              >
                <WarningIcon />
                <span>
                  {problemCount(problems.length)}
                  <span className="wide-only">
                    . {problems.length === 1 ? 'Fix it' : 'Fix them'} to save.
                  </span>
                </span>
              </button>
            ) : (
              <>
                <CheckIcon /> <span>Contrast is good</span>
              </>
            )}
          </div>
          <Button variant="outline" size="sm" className="preview-toggle" onClick={togglePreview}>
            {showPreview ? 'Edit' : 'Preview'}
          </Button>
        </div>
        <div className="toolbar-actions">
          {changes.length > 0 && (
            <Button variant="ghost" onClick={discardChanges}>
              Discard changes
            </Button>
          )}
          <ExportDialog document={document} onFix={openProblems} />
          <SaveDialog
            before={set.version.document}
            after={document}
            palettes={{ before: savedPalette, after: palette }}
            disabled={!valid || changes.length === 0}
            reasonId={reasonId}
            save={async (message) => {
              const undo = undoToast.current;
              const version = await api.saveSet(set.id, {
                baseVersionId: set.version.id,
                message,
                document,
              });
              removeSaved(edits, palette, set.version.document);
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
            onFailedWhileClosed={() =>
              setStatus({ text: 'The version was not saved. Try again.', saved: false })
            }
            onStale={() => {
              queryClient.invalidateQueries({ queryKey: queries.set(set.id).queryKey });
              setStatus({
                text: 'A newer version was saved in the meantime. Your edits now apply on top of it. Review them and save again.',
                saved: false,
              });
            }}
          />
        </div>
      </div>
      <p role="status" className="visually-hidden">
        {announcement}
      </p>

      <div className="editor" data-showing={showPreview ? 'preview' : 'controls'}>
        <div className="controls">
          {showProblems && (
            <ContrastProblems
              document={document}
              problems={problems}
              headingRef={problemsHeading}
              onFix={(values) => {
                // The button that was used goes away with its problem.
                problemsHeading.current?.focus();
                change(values, { label: 'contrast fix' }, 'Fixed.');
              }}
              onShowColor={showColor}
              onClose={() => {
                focusTabs();
                setShowProblems(false);
              }}
            />
          )}
          <Tabs
            className="editor-tabs"
            value={tab}
            onValueChange={(value) => setTab(value as TabName)}
          >
            <TabList aria-label="What to edit">
              {TABS.map(({ value, label, has }) => (
                <Tab key={value} value={value}>
                  {label}
                  {changedIds.some(has) && (
                    <>
                      <span className="changed-dot" aria-hidden="true" />
                      <span className="visually-hidden"> (changed)</span>
                    </>
                  )}
                </Tab>
              ))}
            </TabList>
            {/* These two are kept: one for its generated palettes, one for a font that is loading. */}
            <TabPanel value="colors" keepMounted>
              <ColorsTab
                document={document}
                palette={palette}
                changed={changedIds.some(isColor)}
                onChange={change}
                onReset={() => reset(changedIds.filter(isColor), 'colors', true)}
                onOpenAdvanced={() => {
                  setAdvanced({ group: 'Palette', search: '' });
                  setTab('advanced');
                  requestAnimationFrame(focusTabs);
                }}
              />
            </TabPanel>
            <TabPanel value="font" keepMounted>
              <FontPanel
                active={tab === 'font'}
                document={document}
                changed={changedIds.some(isFont)}
                onChange={(values) => change(values, { label: 'font' })}
                onReset={() => reset(changedIds.filter(isFont), 'font')}
              />
            </TabPanel>
            <TabPanel value="shape">
              <ShapeTab document={document} changes={changes} onChange={change} onReset={reset} />
            </TabPanel>
            <TabPanel value="advanced">
              <AdvancedTab
                document={document}
                view={advanced}
                onViewChange={setAdvanced}
                theme={theme}
                onThemeChange={setTheme}
                changed={new Set(changedIds)}
                errors={errors}
                contrast={contrast}
                onChange={change}
                onReset={reset}
              />
            </TabPanel>
          </Tabs>
        </div>
        <Preview
          document={document}
          saved={set.version.document}
          changed={changes.length > 0}
          theme={theme}
          onThemeChange={setTheme}
        />
      </div>
    </div>
  );
}
