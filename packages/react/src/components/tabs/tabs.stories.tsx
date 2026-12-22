import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tab, TabList, TabPanel, Tabs } from './tabs.js';

const meta = {
  title: 'Components/Tabs',
  component: Tabs,
  args: {
    defaultValue: 'overview',
    children: (
      <>
        <TabList aria-label="Project">
          <Tab value="overview">Overview</Tab>
          <Tab value="activity">Activity</Tab>
          <Tab value="billing" disabled>
            Billing
          </Tab>
        </TabList>
        <TabPanel value="overview">Three people work on this project.</TabPanel>
        <TabPanel value="activity">Nothing happened today.</TabPanel>
        <TabPanel value="billing">Only owners can see this.</TabPanel>
      </>
    ),
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Vertical: Story = { args: { orientation: 'vertical' } };
