import { Checkbox, Stack } from '@gabiliz/forge-react';

export default function CheckboxBasic() {
  return (
    <Stack gap={3}>
      <Checkbox
        label="Email me about new releases"
        description="At most once a month."
        defaultChecked
      />
      <Checkbox label="I accept the terms" required error="Accept the terms to continue." />
      <Checkbox label="Beta features" disabled />
    </Stack>
  );
}
