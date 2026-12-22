import { Button, Stack, Tooltip } from '@gabiliz/forge-react';

export default function TooltipBasic() {
  return (
    <Stack direction="row" wrap>
      <Tooltip content="Visible to everyone with the link">
        <Button>Publish</Button>
      </Tooltip>
      <Tooltip content="Kept for 30 days" placement="bottom">
        <Button variant="outline">Move to trash</Button>
      </Tooltip>
    </Stack>
  );
}
