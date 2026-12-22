import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pagination } from './pagination.js';

const meta = {
  title: 'Components/Pagination',
  component: Pagination,
  args: { count: 20 },
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const FewPages: Story = { args: { count: 3 } };
export const MoreSiblings: Story = { args: { siblings: 2, defaultPage: 10 } };
export const Links: Story = { args: { page: 5, getHref: (page) => `#page-${page}` } };
