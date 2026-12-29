import {
  cssVariables,
  THEME_NAMES,
  type ThemeName,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { type CSSProperties, memo, useMemo, useState } from 'react';
import { Segments } from './choices.tsx';
import { SampleApp } from './sample-app.tsx';
import { THEME_NAMES_SHOWN, THEME_OPTIONS } from './themes.ts';

type View = 'one' | 'all' | 'compare';

const VIEWS: { value: View; label: string }[] = [
  { value: 'one', label: 'One theme' },
  { value: 'all', label: 'All themes' },
  { value: 'compare', label: 'Before and after' },
];

interface PreviewProps {
  document: TokenDocument;
  saved: TokenDocument;
  changed: boolean;
  theme: ThemeName;
  onThemeChange: (theme: ThemeName) => void;
}

/**
 * The sample app with the unsaved tokens. Alone, it can be used like a real page, and a link skips
 * it. Side by side the copies are pictures, so the keyboard does not go through each of them.
 */
export function Preview({ document, saved, changed, theme, onThemeChange }: PreviewProps) {
  const [view, setView] = useState<View>('one');
  return (
    <section aria-labelledby="preview-title" className="preview-pane">
      <div className="preview-tools">
        <h2 id="preview-title">Preview</h2>
        <Segments legend="What to show" options={VIEWS} value={view} onChange={setView} />
        {view !== 'all' && (
          <Segments
            legend="Theme of the preview"
            options={THEME_OPTIONS}
            value={theme}
            onChange={onThemeChange}
          />
        )}
      </div>
      {view === 'one' && (
        <a href="#after-preview" className="skip-preview">
          Skip the preview
        </a>
      )}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable regions must be focusable (WCAG 2.1.1). */}
      <section className="preview-scroll" aria-label="Sample app" tabIndex={0}>
        {view === 'one' && <Frame document={document} theme={theme} />}
        {view === 'all' && (
          <div className="frames" data-count="3">
            {THEME_NAMES.map((name) => (
              <Picture
                key={name}
                title={THEME_NAMES_SHOWN[name]}
                document={document}
                theme={name}
              />
            ))}
          </div>
        )}
        {view === 'compare' && (
          <>
            {!changed && <p className="hint">Nothing changed yet, so both look the same.</p>}
            <div className="frames" data-count="2">
              <Picture title="Saved version" document={saved} theme={theme} />
              <Picture title="With your changes" document={document} theme={theme} />
            </div>
          </>
        )}
      </section>
      <span id="after-preview" tabIndex={-1} />
    </section>
  );
}

function Picture({
  title,
  document,
  theme,
}: {
  title: string;
  document: TokenDocument;
  theme: ThemeName;
}) {
  return (
    <figure>
      <figcaption>{title}</figcaption>
      <div inert>
        <Frame document={document} theme={theme} />
      </div>
    </figure>
  );
}

const App = memo(SampleApp);

/** The tokens are CSS variables on the frame, so everything inside follows them. */
function Frame({ document, theme }: { document: TokenDocument; theme: ThemeName }) {
  const style = useMemo(() => cssVariables(document, theme) as CSSProperties, [document, theme]);
  return (
    <div className="preview" data-theme={theme} data-testid="preview" style={style}>
      <App />
    </div>
  );
}
