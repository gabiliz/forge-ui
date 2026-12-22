import type { Meta, StoryObj } from '@storybook/react-vite';
import { Select } from './select.js';

const meta = {
  title: 'Components/Select',
  component: Select,
  decorators: [(Story) => <div style={{ maxWidth: '22rem', minHeight: '20rem' }}>{Story()}</div>],
  args: {
    label: 'Role',
    items: [
      { value: 'viewer', label: 'Viewer' },
      { value: 'editor', label: 'Editor' },
      { value: 'admin', label: 'Admin' },
      { value: 'owner', label: 'Owner', disabled: true },
    ],
  },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Selected: Story = { args: { defaultValue: 'editor' } };
export const Invalid: Story = { args: { required: true, error: 'Choose a role.' } };
export const Disabled: Story = { args: { disabled: true } };
export const ManyOptions: Story = {
  args: {
    label: 'Year',
    items: Array.from({ length: 60 }, (_, i) => ({ value: `${2027 - i}`, label: `${2027 - i}` })),
  },
};

export const Open: Story = {
  args: { defaultValue: 'editor' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Role' }));
  },
};
