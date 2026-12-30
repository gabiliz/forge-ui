import { Stack } from '@gabiliz/forge-react';
import { Card } from '@gabiliz/forge-react/card';
import type { TokenChange, VersionSummary } from '@gabiliz/forge-shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'react-router';
import { queries } from '../api.ts';
import { Swatch } from '../editor/fields.tsx';
import { formatDate, formatValue, tokenLabel } from '../format.ts';
import { Select } from '../select.tsx';
import { ErrorMessage, Loading } from './messages.tsx';
import { ReleaseDialog } from './release-dialog.tsx';
import { SetHeader } from './set-header.tsx';

export function HistoryPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const set = useQuery(queries.set(id));
  const versions = useQuery(queries.versions(id));
  const error = set.error ?? versions.error;
  if (error) return <ErrorMessage error={error} />;
  if (!set.data || !versions.data) return <Loading />;

  return (
    <>
      <title>{`History · ${set.data.name} · Token Studio`}</title>
      <SetHeader id={id} name={set.data.name} view="history and releases" />
      <h2>Versions</h2>
      <ol className="cards" reversed>
        {versions.data.map((version) => (
          <Card as="li" key={version.id}>
            <Stack direction="row" gap={3} align="center" justify="between" wrap>
              <div>
                <strong>
                  {version.number}. {version.message}
                </strong>
                <div className="muted">
                  {version.createdBy}, {formatDate(version.createdAt)}
                </div>
              </div>
              <VersionRelease
                version={version}
                onReleased={() =>
                  queryClient.invalidateQueries({ queryKey: queries.versions(id).queryKey })
                }
              />
            </Stack>
          </Card>
        ))}
      </ol>
      <h2>Compare</h2>
      {versions.data.length < 2 ? (
        <p>Save a second version to compare.</p>
      ) : (
        <Compare versions={versions.data} />
      )}
    </>
  );
}

function VersionRelease({
  version,
  onReleased,
}: {
  version: VersionSummary;
  onReleased: () => void;
}) {
  if (version.release?.status === 'OPENED' && version.release.prUrl)
    return (
      <a href={version.release.prUrl} target="_blank" rel="noreferrer">
        Pull request for version {version.number} (opens in a new tab)
      </a>
    );
  // Version 1 is the import from the repository, so there is nothing to release.
  return version.number > 1 ? <ReleaseDialog version={version} onReleased={onReleased} /> : null;
}

function Compare({ versions }: { versions: VersionSummary[] }) {
  // The selection is in the URL, so a comparison can be reloaded and bookmarked.
  const [params, setParams] = useSearchParams();
  const pick = (name: string, fallback: VersionSummary | undefined) =>
    versions.find((version) => String(version.number) === params.get(name)) ?? fallback;
  const from = pick('from', versions[1]);
  const to = pick('to', versions[0]);
  const diff = useQuery(queries.diff(from?.id ?? '', to?.id ?? ''));
  const options = versions.map(({ number, message }) => ({
    value: String(number),
    label: `${number}. ${message}`,
  }));
  const choose = (name: string, value: string) =>
    setParams(
      { from: String(from?.number), to: String(to?.number), [name]: value },
      { replace: true, preventScrollReset: true },
    );

  return (
    <>
      <div className="row">
        <Select
          label="From"
          options={options}
          value={String(from?.number)}
          onChange={(event) => choose('from', event.target.value)}
        />
        <Select
          label="To"
          options={options}
          value={String(to?.number)}
          onChange={(event) => choose('to', event.target.value)}
        />
      </div>
      {diff.isPending && <Loading />}
      {diff.isError && <ErrorMessage error={diff.error} />}
      {diff.data && <DiffTable changes={diff.data.changes} />}
    </>
  );
}

function DiffTable({ changes }: { changes: TokenChange[] }) {
  if (changes.length === 0) return <p role="status">These versions have the same values.</p>;
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable regions must be focusable (WCAG 2.1.1).
    <section className="table-scroll" aria-label="Changed tokens" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Token</th>
            <th scope="col">Where</th>
            <th scope="col">Before</th>
            <th scope="col">After</th>
          </tr>
        </thead>
        <tbody>
          {changes.map((change) => (
            <tr key={change.id}>
              <th scope="row">{tokenLabel(change.path)}</th>
              <td>
                {change.file.startsWith('themes/')
                  ? `${change.file.slice(7, -5)} theme`
                  : 'All themes'}
              </td>
              <DiffValue type={change.type} value={change.before} />
              <DiffValue type={change.type} value={change.after} />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function DiffValue({ type, value }: { type: string; value: unknown }) {
  const text = formatValue({ type, value });
  return (
    <td>
      <span className="diff-value">
        {type === 'color' && /^(#|rgba)/.test(text) && <Swatch color={text} />}
        <code>{text}</code>
      </span>
    </td>
  );
}
