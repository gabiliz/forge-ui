import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  Stack,
  TextField,
} from '@gabiliz/forge-react';

export default function PopoverBasic() {
  return (
    <Popover>
      <PopoverTrigger variant="outline">Share</PopoverTrigger>
      <PopoverContent aria-label="Share this page">
        <Stack>
          <TextField label="Email" type="email" placeholder="ada@example.com" />
          <PopoverClose variant="solid">Send invite</PopoverClose>
        </Stack>
      </PopoverContent>
    </Popover>
  );
}
