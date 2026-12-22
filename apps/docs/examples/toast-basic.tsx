'use client';

import { Button, Stack, ToastProvider, useToast } from '@gabiliz/forge-react';

function Buttons() {
  const { toast } = useToast();

  return (
    <Stack direction="row" gap={2} wrap>
      <Button onClick={() => toast({ title: 'Changes saved', tone: 'success' })}>Save</Button>
      <Button
        variant="outline"
        onClick={() =>
          toast({
            title: 'Message archived',
            action: { label: 'Undo', onClick: () => toast({ title: 'Message restored' }) },
          })
        }
      >
        Archive
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast({
            title: 'Could not send',
            description: 'Check your connection and try again.',
            tone: 'danger',
            duration: null,
          })
        }
      >
        Send
      </Button>
    </Stack>
  );
}

export default function ToastBasic() {
  // In an app, put one provider around everything.
  return (
    <ToastProvider>
      <Buttons />
    </ToastProvider>
  );
}
