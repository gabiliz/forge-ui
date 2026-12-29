import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../button/button.js';
import { Alert } from './alert.js';

const meta = {
  title: 'Components/Alert',
  component: Alert,
  args: { children: 'Your plan renews on the first day of each month.' },
  decorators: [(Story) => <div style={{ maxWidth: '28rem' }}>{Story()}</div>],
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Tones: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: '0.5rem' }}>
      <Alert>Your plan renews on the first day of each month.</Alert>
      <Alert tone="success">Your changes are saved.</Alert>
      <Alert tone="warning">Your trial ends in three days.</Alert>
      <Alert tone="danger">The payment failed.</Alert>
    </div>
  ),
};

export const WithTitleAndAction: Story = {
  args: {
    tone: 'danger',
    title: 'The payment failed',
    children: (
      <>
        <p>Check these details:</p>
        <ul>
          <li>The card has not expired.</li>
          <li>
            The <a href="#address">billing address</a> matches.
          </li>
        </ul>
      </>
    ),
    action: <Button variant="outline">Try again</Button>,
  },
};
