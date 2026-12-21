import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from './text.js';

const meta = {
  title: 'Primitives/Text',
  component: Text,
  args: { children: 'The quick brown fox jumps over the lazy dog' },
  argTypes: {
    size: { control: 'select', options: ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'] },
    weight: { control: 'inline-radio', options: ['regular', 'medium', 'semibold', 'bold'] },
    tone: {
      control: 'select',
      options: ['default', 'muted', 'accent', 'danger', 'success', 'warning'],
    },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Polymorphic: `as` changes the rendered element, and its attributes and ref type follow (`<Text as="label" htmlFor>` type-checks, `<Text as="span" htmlFor>` does not).',
      },
    },
  },
} satisfies Meta<typeof Text>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Semantics: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: '0.5rem' }}>
      <Text as="h2" size="2xl" weight="semibold">
        Heading rendered as h2
      </Text>
      <Text as="p" tone="muted">
        Paragraph with muted tone.
      </Text>
      <Text as="p" size="sm" tone="danger">
        Danger text for inline errors.
      </Text>
    </div>
  ),
};
