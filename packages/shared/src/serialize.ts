const LINE_WIDTH = 100;

/**
 * JSON in the format Biome gives the token files: two spaces, and arrays on one line when they fit.
 * A release then changes only the lines whose values changed, and its pull request passes lint.
 */
export function serializeJson(value: unknown): string {
  return `${print(value, '', 0)}\n`;
}

function print(value: unknown, indent: string, column: number): string {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    const oneLine = `[${value.map((item) => JSON.stringify(item)).join(', ')}]`;
    // `column` is where the array starts. The extra character is a possible trailing comma.
    if (column + oneLine.length + 1 <= LINE_WIDTH) return oneLine;
    const items = value.map((item) => inner + print(item, inner, inner.length));
    return `[\n${items.join(',\n')}\n${indent}]`;
  }
  if (value && typeof value === 'object') {
    // JavaScript lists integer keys such as "0" first. The files put DTCG `$` keys first.
    const entries = Object.entries(value).sort(
      ([a], [b]) => Number(b.startsWith('$')) - Number(a.startsWith('$')),
    );
    if (entries.length === 0) return '{}';
    const lines = entries.map(([key, child]) => {
      const start = `${inner}${JSON.stringify(key)}: `;
      return start + print(child, inner, start.length);
    });
    return `{\n${lines.join(',\n')}\n${indent}}`;
  }
  return JSON.stringify(value);
}
