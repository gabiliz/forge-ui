'use client';

import { Alert, Button, Stack } from '@gabiliz/forge-react';
import { useState } from 'react';

export default function AlertBasic() {
  const [saved, setSaved] = useState(false);
  return (
    <Stack align="start">
      <Alert tone="warning" title="Your trial ends in three days">
        Add a payment method to keep your projects.
      </Alert>
      <Button variant="outline" onClick={() => setSaved(!saved)}>
        {saved ? 'Edit again' : 'Save'}
      </Button>
      {/* Stays on the page, so screen readers announce what appears inside it. */}
      <div role="status">{saved && <Alert tone="success">Your changes are saved.</Alert>}</div>
    </Stack>
  );
}
