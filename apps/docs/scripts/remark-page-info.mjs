/**
 * Reads what a page already says, so no page can forget it:
 *
 * - its title and description, from the first heading and the paragraph after it (WCAG 2.4.2);
 * - a name for each table, from the heading above it.
 *
 * A page without a first-level heading, such as the home page, keeps the metadata of the layout.
 */
export default function remarkPageInfo() {
  return (tree) => {
    let heading = 'Table';
    for (const node of tree.children) {
      if (node.type === 'heading') heading = text(node);
      // Becomes a prop of the `table` component in mdx-components.tsx.
      if (node.type === 'table') node.data = { hProperties: { 'data-label': heading } };
    }

    const start = tree.children.findIndex((node) => node.type === 'heading' && node.depth === 1);
    if (start === -1) return;
    const lead = tree.children[start + 1];
    const metadata = { title: text(tree.children[start]) };
    if (lead?.type === 'paragraph') metadata.description = text(lead);
    tree.children.unshift(exportConst('metadata', metadata));
  };
}

const text = (node) => node.value ?? (node.children ?? []).map(text).join('');

/** `export const name = { key: 'value' }`, as the node MDX uses for ESM. */
function exportConst(name, strings) {
  const properties = Object.entries(strings).map(([key, value]) => ({
    type: 'Property',
    kind: 'init',
    key: { type: 'Identifier', name: key },
    value: { type: 'Literal', value },
    method: false,
    shorthand: false,
    computed: false,
  }));
  const declaration = {
    type: 'VariableDeclaration',
    kind: 'const',
    declarations: [
      {
        type: 'VariableDeclarator',
        id: { type: 'Identifier', name },
        init: { type: 'ObjectExpression', properties },
      },
    ],
  };
  return {
    type: 'mdxjsEsm',
    value: '',
    data: {
      estree: {
        type: 'Program',
        sourceType: 'module',
        body: [{ type: 'ExportNamedDeclaration', declaration, specifiers: [], source: null }],
      },
    },
  };
}
