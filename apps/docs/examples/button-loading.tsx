'use client';

import { Button } from '@gabiliz/forge-react';
import { useState } from 'react';

export default function ButtonLoading() {
  const [saving, setSaving] = useState(false);

  const save = () => {
    setSaving(true);
    // In an app, wait for the request instead.
    setTimeout(() => setSaving(false), 2000);
  };

  return (
    <Button loading={saving} onClick={save}>
      {saving ? 'Saving…' : 'Save'}
    </Button>
  );
}
