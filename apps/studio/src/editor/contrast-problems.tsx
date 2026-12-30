import { Alert } from '@gabiliz/forge-react/alert';
import { Badge } from '@gabiliz/forge-react/badge';
import { Button } from '@gabiliz/forge-react/button';
import {
  type ContrastResult,
  explainContrast,
  fixContrast,
  resolveTheme,
  setTokenValues,
  suggestFix,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { type CSSProperties, type RefObject, useMemo } from 'react';
import { THEME_NAMES_SHOWN } from './themes.ts';

/** One color that is hard to see in one theme, on every background where that happens. */
export interface Problem {
  /** The hardest one to see. */
  worst: ContrastResult;
  others: ContrastResult[];
}

/** Groups in the order they first appear. None is empty. */
export function groupBy<T>(items: readonly T[], getKey: (item: T) => string): [T, ...T[]][] {
  const groups = new Map<string, [T, ...T[]]>();
  for (const item of items) {
    const group = groups.get(getKey(item));
    if (group) group.push(item);
    else groups.set(getKey(item), [item]);
  }
  return [...groups.values()];
}

/** One mistake often fails on several backgrounds. Together they are one problem with one fix. */
export function findProblems(results: readonly ContrastResult[]): Problem[] {
  return groupBy(
    results.filter(({ pass }) => !pass),
    ({ theme, foreground }) => `${theme} ${foreground}`,
  ).map((group) => {
    const [worst, ...others] = group.sort((a, b) => (a.ratio ?? 0) - (b.ratio ?? 0));
    return { worst, others };
  });
}

export const problemCount = (count: number) =>
  count === 1 ? '1 contrast problem' : `${count} contrast problems`;

interface ContrastProblemsProps {
  document: TokenDocument;
  problems: Problem[];
  headingRef: RefObject<HTMLHeadingElement | null>;
  onFix: (values: Record<string, unknown>) => void;
  onShowColor: (result: ContrastResult) => void;
  onClose: () => void;
}

export function ContrastProblems({
  document,
  problems,
  headingRef,
  onFix,
  onShowColor,
  onClose,
}: ContrastProblemsProps) {
  const all = useMemo(() => fixContrast(document), [document]);
  return (
    <section id="contrast-problems" aria-labelledby="problems-title" className="problems">
      <div className="group-head">
        <h2 id="problems-title" ref={headingRef} tabIndex={-1}>
          {problems.length === 0 ? 'Contrast is good' : problemCount(problems.length)}
        </h2>
        <Button variant="ghost" size="sm" aria-label="Close contrast problems" onClick={onClose}>
          Close
        </Button>
      </div>
      {problems.length === 0 ? (
        <Alert tone="success">
          Everything is easy to read in every theme, so you can save. Undo takes the last fix back.
        </Alert>
      ) : (
        <>
          <p className="hint">
            Some people could not read or see these. Fix them to save this version.
          </p>
          {problems.length > 1 &&
            (all.fix ? (
              <div>
                <Button onClick={() => onFix(all.fix.values)}>Fix everything</Button>
              </div>
            ) : (
              <Alert tone="warning">{all.reason}</Alert>
            ))}
          <ul className="problem-list">
            {problems.map((problem) => (
              <ProblemCard
                key={`${problem.worst.theme} ${problem.worst.foreground}`}
                document={document}
                problem={problem}
                onFix={onFix}
                onShowColor={onShowColor}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function ProblemCard({
  document,
  problem: { worst, others },
  onFix,
  onShowColor,
}: Pick<ContrastProblemsProps, 'document' | 'onFix' | 'onShowColor'> & { problem: Problem }) {
  const { message, where, why, foregroundName } = explainContrast(worst);
  const { fix, reason } = useMemo(() => suggestFix(document, worst), [document, worst]);
  const fixed = useMemo(
    () => fix && resolveTheme(setTokenValues(document, fix.values), worst.theme),
    [document, fix, worst.theme],
  );
  const alsoOn = others.map((other) => explainContrast(other).backgroundName);
  return (
    <li className="problem">
      <div className="group-head">
        <Badge>{THEME_NAMES_SHOWN[worst.theme]}</Badge>
        <strong>{message}</strong>
      </div>
      <p className="hint">
        {where} {why}
        {alsoOn.length > 0 && ` It also fails on ${new Intl.ListFormat('en').format(alsoOn)}.`}
      </p>
      <div className="before-after">
        <figure>
          <Sample
            role={worst.foreground}
            foreground={worst.foregroundColor}
            background={worst.backgroundColor}
          />
          <figcaption>Now</figcaption>
        </figure>
        {fixed && (
          <figure>
            <Sample
              role={worst.foreground}
              foreground={fixed.get(worst.foreground) ?? null}
              background={fixed.get(worst.background) ?? null}
            />
            <figcaption>After the fix</figcaption>
          </figure>
        )}
      </div>
      {fix ? (
        <>
          <ul className="fix-changes">
            {fix.changes.map((change) => (
              <li key={change.id}>{change.message}</li>
            ))}
          </ul>
          <div className="row">
            <Button
              variant="outline"
              size="sm"
              aria-label={`Fix this: ${foregroundName} in the ${THEME_NAMES_SHOWN[worst.theme].toLowerCase()} theme`}
              onClick={() => onFix(fix.values)}
            >
              Fix this
            </Button>
          </div>
        </>
      ) : (
        <>
          <p>{reason}</p>
          <div className="row">
            <Button variant="outline" size="sm" onClick={() => onShowColor(worst)}>
              Show the color
            </Button>
          </div>
        </>
      )}
    </li>
  );
}

const SAMPLE_TEXT: Record<string, string> = {
  'fg.default': 'A title or paragraph',
  'fg.muted': 'Secondary text',
  'accent.fg': 'A link',
  'danger.fg': 'This field is required',
  'success.fg': 'Changes saved',
  'warning.fg': 'Almost out of space',
};

/** The real thing with two colors: text, a button, a field border or a focus ring. */
function Sample({
  role,
  foreground,
  background,
}: {
  role: string;
  foreground: string | null;
  background: string | null;
}) {
  const style = {
    '--sample-fg': foreground ?? 'transparent',
    '--sample-bg': background ?? 'transparent',
  } as CSSProperties;
  return (
    <span className="problem-sample" data-role={role} aria-hidden="true" style={style}>
      <span>{role === 'fg.on-accent' ? 'Button' : SAMPLE_TEXT[role]}</span>
    </span>
  );
}
