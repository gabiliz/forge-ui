import { Button, Stack, TextField } from '@gabiliz/forge-react';

export default function StackBasic() {
  return (
    <Stack as="form" gap={5}>
      <TextField label="Name" />
      <TextField label="Email" type="email" />
      <Stack direction="row" gap={2} justify="end" wrap>
        <Button variant="outline">Cancel</Button>
        <Button>Save</Button>
      </Stack>
    </Stack>
  );
}
