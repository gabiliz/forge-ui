import props from '../generated/props.json' with { type: 'json' };

/** Renders the `code` spans used in doc comments. */
function withCode(text: string) {
  return (
    text
      .split(/`([^`]+)`/)
      // biome-ignore lint/suspicious/noArrayIndexKey: static text, the parts never move.
      .map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))
  );
}

/** Props read from the component's TypeScript types by scripts/generate-props.ts. */
export function PropsTable({ of }: { of: keyof typeof props }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable regions must be focusable (WCAG 2.1.1).
    <section className="table-scroll" aria-label={`${of} props`} tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Prop</th>
            <th scope="col">Type</th>
            <th scope="col">Default</th>
            <th scope="col">Description</th>
          </tr>
        </thead>
        <tbody>
          {props[of].map((prop) => (
            <tr key={prop.name}>
              <th scope="row">
                <code>{prop.name}</code>
                {prop.required && <span className="required"> required</span>}
              </th>
              <td>
                <code>{prop.type}</code>
              </td>
              <td>{prop.defaultValue ? <code>{prop.defaultValue}</code> : '–'}</td>
              <td>{prop.description ? withCode(prop.description) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
