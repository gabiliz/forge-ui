import { Button, Popover, PopoverContent, PopoverTrigger, Stack } from '@gabiliz/forge-react';

export default function TooltipTouch() {
  return (
    <Stack direction="row">
      <Button>Publish</Button>
      <Popover>
        <PopoverTrigger variant="outline" aria-label="About publishing">
          ?
        </PopoverTrigger>
        <PopoverContent aria-label="About publishing">
          Visible to everyone with the link.
        </PopoverContent>
      </Popover>
    </Stack>
  );
}
