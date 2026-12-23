import { vars } from '@gabiliz/forge-tokens';

const { brand, gray, blue, red, green, amber, alpha, ...semantic } = vars.color;

/** Every semantic color token, read from the package. Swatches follow the active theme. */
export function TokenTable() {
  const rows = Object.entries(semantic).flatMap(([group, tokens]) =>
    Object.entries(tokens as Record<string, string>).map(([name, ref]) => ({
      path: `${group}.${name}`,
      ref,
    })),
  );
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable regions must be focusable (WCAG 2.1.1).
    <section className="table-scroll" aria-label="Semantic color tokens" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Token</th>
            <th scope="col">CSS variable</th>
            <th scope="col">Color</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ path, ref }) => (
            <tr key={path}>
              <th scope="row">{path}</th>
              <td>
                <code>{ref.slice(4, -1)}</code>
              </td>
              <td>
                <div className="swatch" style={{ background: ref }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
