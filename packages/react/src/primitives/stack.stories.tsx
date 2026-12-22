import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../components/button/button.js';
import { Stack } from './stack.js';

const meta = {
  title: 'Primitives/Stack',
  component: Stack,
  args: {
    children: (
      <>
        <Button>One</Button>
        <Button>Two</Button>
        <Button>Three</Button>
      </>
    ),
  },
} satisfies Meta<typeof Stack>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Column: Story = {};
export const Row: Story = { args: { direction: 'row', gap: 2 } };
export const Spread: Story = { args: { direction: 'row', justify: 'between', wrap: true } };
