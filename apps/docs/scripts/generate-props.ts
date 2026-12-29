/** Writes generated/props.json from the components' TypeScript types and JSDoc. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withCustomConfig } from 'react-docgen-typescript';

const root = join(import.meta.dirname, '../../..');
const source = join(root, 'packages/react/src');

const parser = withCustomConfig(join(root, 'packages/react/tsconfig.build.json'), {
  shouldExtractLiteralValuesFromEnum: true,
  shouldRemoveUndefinedFromOptional: true,
  savePropValueAsString: true,
  // Skip inherited DOM attributes: only props declared in this repo are documented.
  propFilter: (prop) => !prop.parent?.fileName.includes('node_modules'),
});

const files = [
  'components/accordion/accordion',
  'components/alert/alert',
  'components/badge/badge',
  'components/button/button',
  'components/calendar/calendar',
  'components/card/card',
  'components/checkbox/checkbox',
  'components/combobox/combobox',
  'components/date-picker/date-picker',
  'components/dialog/dialog',
  'components/dropdown-menu/dropdown-menu',
  'components/pagination/pagination',
  'components/popover/popover',
  'components/progress/progress',
  'components/radio-group/radio-group',
  'components/select/select',
  'components/skeleton/skeleton',
  'components/slider/slider',
  'components/switch/switch',
  'components/table/table',
  'components/tabs/tabs',
  'components/text-field/text-field',
  'components/textarea/textarea',
  'components/toast/toast',
  'components/tooltip/tooltip',
  'primitives/stack',
];
const docs = parser.parse(files.map((file) => join(source, `${file}.tsx`)));

const output = Object.fromEntries(
  docs.map((component) => [
    component.displayName,
    Object.values(component.props)
      .map((prop) => ({
        name: prop.name,
        type:
          prop.type.name === 'enum' && Array.isArray(prop.type.value)
            ? prop.type.value.map(({ value }: { value: string }) => value).join(' | ')
            : prop.type.name,
        required: prop.required,
        defaultValue: prop.defaultValue ? String(prop.defaultValue.value) : null,
        description: prop.description.replace(/\s+/g, ' '),
      }))
      .sort((a, b) => Number(b.required) - Number(a.required) || a.name.localeCompare(b.name)),
  ]),
);

const target = join(import.meta.dirname, '../generated');
mkdirSync(target, { recursive: true });
writeFileSync(join(target, 'props.json'), `${JSON.stringify(output, null, 2)}\n`);
console.log(
  Object.entries(output)
    .map(([name, props]) => `${name}: ${props.length}`)
    .join(', '),
);
