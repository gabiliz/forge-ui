import type { Meta, StoryObj } from '@storybook/react-vite';
import { Skeleton } from './skeleton.js';

const meta = {
  title: 'Components/Skeleton',
  component: Skeleton,
  decorators: [(Story) => <div style={{ maxWidth: '20rem' }}>{Story()}</div>],
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Lines: Story = {
  args: { lines: 3 },
};

export const Block: Story = {
  args: { shape: 'block' },
};

/** The container announces the loading once, and the skeletons stay silent. */
export const LoadingRegion: Story = {
  render: () => (
    <section aria-label="Profile" aria-busy="true" style={{ display: 'grid', gap: '0.5rem' }}>
      <span role="status">Loading the profile…</span>
      <Skeleton
        shape="block"
        style={{ inlineSize: '3rem', blockSize: '3rem', borderRadius: '50%' }}
      />
      <Skeleton lines={3} />
    </section>
  ),
};
