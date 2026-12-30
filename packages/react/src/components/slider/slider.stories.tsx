import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { Slider } from './slider.js';

const meta = {
  title: 'Components/Slider',
  component: Slider,
  args: { label: 'Volume', defaultValue: 40 },
  decorators: [(Story) => <div style={{ maxWidth: '20rem' }}>{Story()}</div>],
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Formatted: Story = {
  args: {
    label: 'Opacity',
    description: 'Lower values show more of what is behind.',
    defaultValue: 75,
    formatValue: (value) => `${value}%`,
  },
};

export const CustomTrack: Story = {
  args: { label: 'Hue', max: 359, defaultValue: 220, formatValue: (value) => `${value}°` },
  render: (args) => (
    <div
      dir="ltr"
      style={
        {
          '--slider-track':
            'linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red)',
          '--slider-thumb': 'hsl(220 100% 50%)',
        } as CSSProperties
      }
    >
      <Slider {...args} />
    </div>
  ),
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const RightToLeft: Story = {
  args: { label: 'עוצמה', defaultValue: 25 },
  render: (args) => (
    <div dir="rtl">
      <Slider {...args} />
    </div>
  ),
};
