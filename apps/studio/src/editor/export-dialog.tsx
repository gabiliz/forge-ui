import { Button } from '@gabiliz/forge-react/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@gabiliz/forge-react/dialog';
import { type TokenDocument, themeCss } from '@gabiliz/forge-shared';
import color from '@gabiliz/forge-tokens/json/core/color.json';
import dimension from '@gabiliz/forge-tokens/json/core/dimension.json';
import shadow from '@gabiliz/forge-tokens/json/core/shadow.json';
import typography from '@gabiliz/forge-tokens/json/core/typography.json';
import dark from '@gabiliz/forge-tokens/json/themes/dark.json';
import highContrast from '@gabiliz/forge-tokens/json/themes/high-contrast.json';
import light from '@gabiliz/forge-tokens/json/themes/light.json';
import { useMemo, useState } from 'react';

/** What an app gets from Forge UI without a theme of its own. */
const DEFAULTS: TokenDocument = {
  'core/color.json': color,
  'core/dimension.json': dimension,
  'core/typography.json': typography,
  'core/shadow.json': shadow,
  'themes/light.json': light,
  'themes/dark.json': dark,
  'themes/high-contrast.json': highContrast,
};

const FILE_NAME = 'forge-theme.css';
const USAGE = `import '@gabiliz/forge-react/styles.css';\nimport './${FILE_NAME}';`;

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
