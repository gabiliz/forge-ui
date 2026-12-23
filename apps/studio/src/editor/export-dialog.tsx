import { Button } from '@gabiliz/forge-react/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@gabiliz/forge-react/dialog';
import { activeOption, listTokens, type TokenDocument, themeCss } from '@gabiliz/forge-shared';
import { useMemo, useState } from 'react';
import { DEFAULTS, STYLE } from './defaults.ts';

const FILE_NAME = 'forge-theme.css';
const USAGE = `import '@gabiliz/forge-react/styles.css';\nimport './${FILE_NAME}';`;

/** How to load the chosen font. The stylesheet only names it. Null when there is nothing to load. */
function fontSetup(tokens: TokenDocument): string | null {
  const name = activeOption(tokens, STYLE.font)?.name;
  if (!name || name === 'System') return null;
  const font = `@fontsource/${name.toLowerCase().replaceAll(' ', '-')}`;
  const weights = [
    ...new Set(
      listTokens(tokens)
        .filter(({ type }) => type === 'fontWeight')
        .map(({ value }) => value),
    ),
  ];
  return [
    `// npm install ${font}`,
    ...weights.map((weight) => `import '${font}/${weight}.css';`),
  ].join('\n');
}

/** The tokens as a stylesheet for one app. Forge UI itself does not change. */
export function ExportDialog({
  document: tokens,
  disabled,
}: {
  document: TokenDocument;
  disabled: boolean;
}) {
  const [status, setStatus] = useState('');
  const css = useMemo(() => (disabled ? null : themeCss(tokens, DEFAULTS)), [tokens, disabled]);

  const font = useMemo(() => fontSetup(tokens), [tokens]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(css ?? '');
      setStatus('Copied.');
    } catch {
      setStatus('The browser blocked the copy. Select the text or download the file.');
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([css ?? ''], { type: 'text/css' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = FILE_NAME;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Dialog onOpenChange={() => setStatus('')}>
      <DialogTrigger variant="outline" disabled={disabled}>
        Use in a project
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Use in a project</DialogTitle>
        <DialogDescription>
          This stylesheet gives one project these tokens. Forge UI stays the same for everyone else.
        </DialogDescription>
        {css === null ? (
          <p>These are the default tokens, so a project needs no extra stylesheet.</p>
        ) : (
          <>
            <Code label="Load it after Forge UI's styles" text={USAGE} />
            {font && <Code label="Load the font" text={font} />}
            <Code label={FILE_NAME} text={css} />
          </>
        )}
        <p role="status" className="muted">
          {status}
        </p>
        <div className="row end">
          <DialogClose>Close</DialogClose>
          {css !== null && (
            <>
              <Button variant="outline" onClick={download}>
                Download
              </Button>
              <Button onClick={copy}>Copy CSS</Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Code({ label, text }: { label: string; text: string }) {
  return (
    <figure className="code">
      <figcaption>{label}</figcaption>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable regions must be focusable (WCAG 2.1.1). */}
      <section tabIndex={0} aria-label={label}>
        <pre>{text}</pre>
      </section>
    </figure>
  );
}
