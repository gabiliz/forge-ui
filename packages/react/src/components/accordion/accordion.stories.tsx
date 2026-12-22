import type { Meta, StoryObj } from '@storybook/react-vite';
import { Accordion, AccordionItem } from './accordion.js';

const meta = {
  title: 'Components/Accordion',
  component: Accordion,
  args: {
    children: (
      <>
        <AccordionItem value="shipping" title="How long does shipping take?">
          Three to five business days.
        </AccordionItem>
        <AccordionItem value="returns" title="Can I return an order?">
          Yes, within 30 days of delivery.
        </AccordionItem>
        <AccordionItem value="gifts" title="Do you wrap gifts?" disabled>
          Soon.
        </AccordionItem>
      </>
    ),
  },
} satisfies Meta<typeof Accordion>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Multiple: Story = { args: { multiple: true, defaultValue: ['shipping', 'returns'] } };
