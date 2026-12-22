import { Stack, Switch } from '@gabiliz/forge-react';

export default function SwitchBasic() {
  return (
    <Stack gap={3}>
      <Switch label="Desktop notifications" defaultChecked />
      <Switch label="Weekly summary" description="Sent every Monday." />
      <Switch label="SMS alerts" disabled />
    </Stack>
  );
}
