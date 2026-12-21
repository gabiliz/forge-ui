import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { codeToHtml } from 'shiki';
import { examples } from '../examples';

/** Renders an example and the source of that same file, so the code shown is the code running. */
export async function Example({ name }: { name: keyof typeof examples }) {
  const Component = examples[name];
  const source = await readFile(join(process.cwd(), 'examples', `${name}.tsx`), 'utf8');
  const html = await codeToHtml(source.trim(), {
    lang: 'tsx',
    themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
    defaultColor: false,
  });
  return (
    <div className="example">
      <div className="example-preview">
        <Component />
      </div>
      <details>
        <summary>Show code</summary>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: Shiki output of a file in this repo. */}
        <div dangerouslySetInnerHTML={{ __html: html }} />
      </details>
    </div>
  );
}
