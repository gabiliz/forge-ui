'use client';

import { Checkbox, Stack } from '@gabiliz/forge-react';
import { useState } from 'react';

const all = ['Read', 'Write', 'Delete'];

export default function CheckboxIndeterminate() {
  const [selected, setSelected] = useState(['Read']);
  const toggle = (item: string) =>
    setSelected(
      selected.includes(item) ? selected.filter((other) => other !== item) : [...selected, item],
    );

  return (
    <Stack gap={3}>
      <Checkbox
        label="All permissions"
        checked={selected.length === all.length}
        indeterminate={selected.length > 0 && selected.length < all.length}
        onChange={() => setSelected(selected.length === all.length ? [] : all)}
      />
      {all.map((item) => (
        <Checkbox
          key={item}
          label={item}
          checked={selected.includes(item)}
          onChange={() => toggle(item)}
        />
      ))}
    </Stack>
  );
}
