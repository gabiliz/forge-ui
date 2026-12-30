import { Alert } from '@gabiliz/forge-react/alert';
import type { ContrastResult, ThemeName } from '@gabiliz/forge-shared';

/** Rounds down, so 4.499 never reads as a passing 4.5. */
const formatRatio = (ratio: number | null) =>
  ratio === null ? 'Unknown' : `${(Math.floor(ratio * 100) / 100).toFixed(2)}`;

export function ContrastPanel({ results, theme }: { results: ContrastResult[]; theme: ThemeName }) {
  const failing = results.filter((result) => !result.pass);
  const elsewhere = failing.filter((result) => result.theme !== theme);
  const rows = results.filter((result) => result.theme === theme);

  return (
    <section aria-labelledby="contrast-title">
      <h2 id="contrast-title">Contrast</h2>
      <Alert tone={failing.length > 0 ? 'danger' : 'success'} announce="polite">
        {failing.length === 0
          ? `All ${results.length} pairs pass in every theme.`
          : `${failing.length} of ${results.length} pairs fail. Fix them to save.`}
        {elsewhere.length > 0 &&
          ` Failing in other themes: ${[...new Set(elsewhere.map((r) => r.theme))].join(', ')}.`}
      </Alert>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable regions must be focusable (WCAG 2.1.1). */}
      <section className="table-scroll" aria-label="Contrast pairs" tabIndex={0}>
        <table>
          <caption>Pairs in the {theme} theme.</caption>
          <thead>
            <tr>
              <th scope="col">Pair</th>
              <th scope="col">Sample</th>
              <th scope="col">Ratio</th>
              <th scope="col">Needs</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.foreground}/${row.background}`}>
                <th scope="row">
                  {row.foreground} on {row.background}
                </th>
                <td>
                  <span
                    aria-hidden="true"
                    className="sample"
                    data-kind={row.kind}
                    style={{
                      color: row.foregroundColor ?? undefined,
                      backgroundColor: row.backgroundColor ?? undefined,
                    }}
                  >
                    {row.kind === 'text' ? 'Aa' : ''}
                  </span>
                </td>
                <td>{formatRatio(row.ratio)}</td>
                <td>{row.required}</td>
                <td className="result" data-pass={row.pass}>
                  {row.pass ? `Pass ${row.level}` : 'Fail'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}
