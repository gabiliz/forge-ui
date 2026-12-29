/** Writes generated/props.json from the components' TypeScript types and JSDoc. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withCustomConfig } from 'react-docgen-typescript';

const root = join(import.meta.dirname, '../../..');

/** Reads components of one package. Paths are relative to its `src`, without the extension. */
const parse = (name: string, files: string[]) =>
  withCustomConfig(join(root, 'packages', name, 'tsconfig.build.json'), {
    shouldExtractLiteralValuesFromEnum: true,
    shouldRemoveUndefinedFromOptional: true,
    savePropValueAsString: true,
    // Skip inherited DOM attributes: only props declared in this repo are documented.
    propFilter: (prop) => !prop.parent?.fileName.includes('node_modules'),
  }).parse(files.map((file) => join(root, 'packages', name, 'src', `${file}.tsx`)));

const react = parse('react', [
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
]);
const charts = parse('charts', [
  'components/bar-chart/bar-chart',
  'components/line-chart/line-chart',
  'components/sparkline/sparkline',
]);

const output = Object.fromEntries(
  [...react, ...charts].map((component) => [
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
