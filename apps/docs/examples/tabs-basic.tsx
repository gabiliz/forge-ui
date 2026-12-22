import { Tab, TabList, TabPanel, Tabs } from '@gabiliz/forge-react';

export default function TabsBasic() {
  return (
    <Tabs defaultValue="overview">
      <TabList aria-label="Project">
        <Tab value="overview">Overview</Tab>
        <Tab value="activity">Activity</Tab>
        <Tab value="billing" disabled>
          Billing
        </Tab>
        <Tab value="settings">Settings</Tab>
      </TabList>
      <TabPanel value="overview">Three people work on this project.</TabPanel>
      <TabPanel value="activity">Nothing happened today.</TabPanel>
      <TabPanel value="billing">Only owners can see this.</TabPanel>
      <TabPanel value="settings">The project is private.</TabPanel>
    </Tabs>
  );
}
