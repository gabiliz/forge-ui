import {
  Badge,
  Button,
  Card,
  Combobox,
  DatePicker,
  Stack,
  Text,
  TextField,
} from '@gabiliz/forge-react';
import { cssVariables, type ThemeName, type TokenDocument } from '@gabiliz/forge-shared';
import { type CSSProperties, useMemo } from 'react';

const FRUITS = ['Apple', 'Banana', 'Cherry', 'Grape', 'Mango'].map((label) => ({
  value: label,
  label,
}));

/** The published components, with the unsaved tokens set as CSS variables on their container. */
export function Preview({ document, theme }: { document: TokenDocument; theme: ThemeName }) {
  const style = useMemo(() => cssVariables(document, theme) as CSSProperties, [document, theme]);
  return (
    <section aria-labelledby="preview-title">
      <h2 id="preview-title">Preview</h2>
      <div className="preview" data-theme={theme} data-testid="preview" style={style}>
        <div className="row">
          <Button>Solid</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
        </div>
        <TextField label="Email" description="We never share it." defaultValue="ada@example.com" />
        <TextField label="Project name" error="This name is taken." defaultValue="forge" />
        <Combobox label="Fruit" items={FRUITS} defaultValue="Cherry" />
        <DatePicker label="Date" />
        <div className="row">
          {(['success', 'warning', 'danger'] as const).map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
        </div>
        <Card variant="elevated">
          <Stack gap={2} align="start">
            <Text as="p" size="xl" weight="bold">
              Card title
            </Text>
            <Text as="p" tone="muted">
              Muted text on a surface, with the large shadow.
            </Text>
            <code>font.family.mono</code>
          </Stack>
        </Card>
      </div>
    </section>
  );
}
