import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './card.js';

const meta = {
  title: 'Components/Card',
  component: Card,
  decorators: [(Story) => <div style={{ maxWidth: '24rem', padding: '1rem' }}>{Story()}</div>],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

const content = (
  <>
    <strong>Monthly report</strong>
    <p>
      Updated on Friday. <a href="#report">Read the report</a>
    </p>
  </>
);

export const Outline: Story = { args: { children: content } };

export const Elevated: Story = { args: { variant: 'elevated', children: content } };

export const List: Story = {
  render: () => (
    <ul style={{ display: 'grid', gap: '0.75rem', margin: 0, padding: 0, listStyle: 'none' }}>
      {['Light theme', 'Dark theme'].map((name) => (
        <Card as="li" key={name} padding={3}>
          {name}
        </Card>
      ))}
    </ul>
  ),
};
