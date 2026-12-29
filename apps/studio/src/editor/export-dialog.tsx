import { Alert } from '@gabiliz/forge-react/alert';
import { Button } from '@gabiliz/forge-react/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@gabiliz/forge-react/dialog';
import { Tab, TabList, TabPanel, Tabs } from '@gabiliz/forge-react/tabs';
import {
  type ExportBlocker,
  type ExportPart,
  explainContrast,
  exportProject,
  type ProjectExport,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { useMemo, useRef, useState } from 'react';
import { DEFAULTS } from './defaults.ts';
import { useFonts } from './font-store.ts';
import './export-dialog.css';

const AGENT_FILE = 'forge-ui-setup.md';

type ContrastBlocker = Extract<ExportBlocker, { kind: 'contrast' }>;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
type Ready = Extract<ProjectExport, { parts: ExportPart[] }>;
/** Copies `text`. `name` says which part it is, and `box` holds it, to select if copying is blocked. */
type Copy = (text: string, name: string, box: HTMLElement | null) => void;

function download(fileName: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** How a project gets this look. Forge UI itself does not change. */
export function ExportDialog({
  document: tokens,
  onFix,
}: {
  document: TokenDocument;
  /** Called when the person chooses to fix failing contrast, after the dialog closes. */
  onFix?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  // Also brings back this set's fonts, so the preview has them while the font panel is closed.
  const { sources } = useFonts(tokens);

  const copy: Copy = async (text, name, box) => {
    setStatus('');
    try {
      await navigator.clipboard.writeText(text);
      setStatus(`Copied: ${name}.`);
    } catch {
      if (box) {
        box.focus();
        window.getSelection()?.selectAllChildren(box);
      }
      setStatus(
        `The browser blocked the copy of ${name}. Its text is selected: press Ctrl+C, or ⌘C on a Mac.`,
      );
    }
  };

  const fix = onFix
    ? () => {
        setOpen(false);
        // After the dialog has given the focus back, so that `onFix` can move it.
        setTimeout(onFix);
      }
    : undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setStatus('');
      }}
    >
      <DialogTrigger variant="outline">Use in a project</DialogTrigger>
      <DialogContent className="export-dialog">
        <DialogTitle>Use in a project</DialogTitle>
        <DialogDescription>
          Give one project this look. Forge UI stays the same for everyone else.
        </DialogDescription>
        <ExportBody
          tokens={tokens}
          sources={sources}
          status={status}
          copy={copy}
          onFix={fix}
          // What was copied is on the other tab now.
          onTab={() => setStatus('')}
        />
      </DialogContent>
    </Dialog>
  );
}

function ExportBody({
  tokens,
  sources,
  status,
  copy,
  onFix,
  onTab,
}: {
  onTab: () => void;
  tokens: TokenDocument;
  sources: Parameters<typeof exportProject>[2];
  status: string;
  copy: Copy;
  onFix: (() => void) | undefined;
}) {
  const result = useMemo(() => exportProject(tokens, DEFAULTS, sources), [tokens, sources]);
  const blocked = result.state === 'blocked';
  return (
    <>
      {blocked ? (
        <Blocked reasons={result.reasons} onFix={onFix} />
      ) : (
        <Setup result={result} copy={copy} onTab={onTab} />
      )}
      <div className="export-footer">
        <p role="status">{status}</p>
        <DialogClose>{blocked ? 'Back to the editor' : 'Close'}</DialogClose>
      </div>
    </>
  );
}

function Blocked({
  reasons,
  onFix,
}: {
  reasons: ExportBlocker[];
  onFix: (() => void) | undefined;
}) {
  const byColor = new Map<string, [ContrastBlocker, ...ContrastBlocker[]]>();
  for (const reason of reasons) {
    if (reason.kind !== 'contrast') continue;
    const group = byColor.get(reason.result.foreground);
    if (group) group.push(reason);
    else byColor.set(reason.result.foreground, [reason]);
  }
  const contrast = byColor.size > 0;
  return (
    <>
      <Alert tone="warning" title="This look cannot be used in a project yet">
        {contrast
          ? 'Some text or borders are hard to see. Fix them, then come back here.'
          : 'Some values are not valid. Fix them, then come back here.'}
      </Alert>
      <ul className="export-reasons">
        {[...byColor].map(([color, failures]) => (
          // The reason depends only on the color in front, so it is said once for all of them.
          <li key={color}>
            <strong>{capitalize(explainContrast(failures[0].result).foregroundName)}</strong>
            <span>{explainContrast(failures[0].result).why}</span>
            <ul>
              {failures.map((failure) => (
                <li key={failure.message}>{failure.message}</li>
              ))}
            </ul>
          </li>
        ))}
        {reasons.map(
          (reason) =>
            reason.kind === 'value' && (
              <li key={reason.message}>
                <strong>A value in the token list is not valid.</strong>
                <span>{reason.message}</span>
              </li>
            ),
        )}
      </ul>
      {contrast && onFix && (
        <div className="export-actions">
          <Button onClick={onFix}>Fix the contrast</Button>
        </div>
      )}
    </>
  );
}

function Setup({ result, copy, onTab }: { result: Ready; copy: Copy; onTab: () => void }) {
  const ownFont = result.parts.some(({ id, language }) => id === 'font' && language === 'css');
  const instructions = useRef<HTMLElement>(null);
  return (
    <>
      {result.warnings.length > 0 && (
        <Alert tone="warning" title="Check this first">
          {result.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </Alert>
      )}
      {result.state === 'default' && (
        <Alert title="This is the default look">
          No theme file is needed. You only install Forge UI and load it.
        </Alert>
      )}
      <Tabs defaultValue="self" onValueChange={onTab}>
        <TabList aria-label="How to set it up">
          <Tab value="self">Set it up yourself</Tab>
          <Tab value="agent">For your AI agent</Tab>
        </TabList>
        <TabPanel value="self">
          <ol className="export-steps">
            {result.parts.map((part, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: two parts can have the same id, and the list only changes as a whole.
              <Step key={`${part.id}-${index}`} part={part} copy={copy} />
            ))}
          </ol>
        </TabPanel>
        <TabPanel value="agent">
          <div className="export-block">
            <p>
              Paste these instructions into a coding agent, such as Claude Code or Cursor, inside
              your project, and it sets this up for you.
            </p>
            {ownFont && (
              <p>
                Your font file is not in the text. Put it in the project yourself: the first tab
                says where.
              </p>
            )}
            <Code ref={instructions} label="Instructions for your agent" wrap>
              {result.agentInstructions}
            </Code>
            <div className="export-actions">
              <Button
                onClick={() =>
                  copy(result.agentInstructions, 'the instructions', instructions.current)
                }
              >
                Copy instructions
              </Button>
              <Button
                variant="outline"
                onClick={() => download(AGENT_FILE, result.agentInstructions, 'text/markdown')}
              >
                Download as Markdown
              </Button>
            </div>
          </div>
        </TabPanel>
      </Tabs>
    </>
  );
}

function Step({ part, copy }: { part: ExportPart; copy: Copy }) {
  const box = useRef<HTMLElement>(null);
  const { title, code, fileName, note } = part;
  return (
    <li>
      <div className="export-block">
        <h3>{title}</h3>
        {note && <p className="export-note">{note}</p>}
        <Code ref={box} label={`Code: ${title}`}>
          {code}
        </Code>
        <div className="export-actions">
          <Button
            size="sm"
            variant="outline"
            aria-label={`Copy: ${title}`}
            onClick={() => copy(code, title, box.current)}
          >
            Copy
          </Button>
          {fileName && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Download ${fileName}`}
              onClick={() => download(fileName, code, 'text/css')}
            >
              Download {fileName}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

function Code({
  ref,
  label,
  wrap,
  children,
}: {
  ref: React.Ref<HTMLElement>;
  label: string;
  wrap?: boolean;
  children: string;
}) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable regions must be focusable (WCAG 2.1.1).
    <section ref={ref} tabIndex={0} aria-label={label} className="export-code">
      <pre data-wrap={wrap || undefined}>{children}</pre>
    </section>
  );
}
