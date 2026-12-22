import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuTrigger,
} from './dropdown-menu.js';

const meta = {
  title: 'Components/DropdownMenu',
  component: DropdownMenu,
  args: {
    children: (
      <>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Rename</DropdownMenuItem>
          <DropdownMenuItem disabled>Duplicate</DropdownMenuItem>
          <DropdownMenuSub label="Export as">
            <DropdownMenuItem>PDF</DropdownMenuItem>
            <DropdownMenuSub label="Image">
              <DropdownMenuItem>PNG</DropdownMenuItem>
              <DropdownMenuItem>SVG</DropdownMenuItem>
            </DropdownMenuSub>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem tone="danger">Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </>
    ),
  },
} satisfies Meta<typeof DropdownMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Actions' }));
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Export as' }));
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Image' }));
  },
};
export const RightToLeft: Story = {
  ...Open,
  decorators: [(Story) => <div dir="rtl">{Story()}</div>],
};
