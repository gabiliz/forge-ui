import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stack } from '../../primitives/stack.js';
import { Button } from '../button/button.js';
import { Tooltip } from './tooltip.js';

const meta = {
  title: 'Components/Tooltip',
  component: Tooltip,
  decorators: [(Story) => <div style={{ padding: '4rem' }}>{Story()}</div>],
  args: { content: 'Visible to everyone', children: <Button>Publish</Button> },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Open: Story = {
  play: async ({ userEvent }) => {
    await userEvent.tab();
  },
};
export const Bottom: Story = { ...Open, args: { placement: 'bottom' } };
export const LongText: Story = {
  ...Open,
  args: { content: 'Everyone with the link can read this page, even without an account.' },
};
/** The first one waits. The ones next to it then show at once. */
export const Toolbar: Story = {
  render: () => (
    <Stack direction="row" gap={2}>
      {['Bold', 'Italic', 'Underline'].map((name) => (
        <Tooltip key={name} content={`${name} text`}>
          <Button variant="outline">{name}</Button>
        </Tooltip>
      ))}
    </Stack>
  ),
};
