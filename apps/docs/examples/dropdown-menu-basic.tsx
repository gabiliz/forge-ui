'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuTrigger,
  Stack,
  Text,
} from '@gabiliz/forge-react';
import { useState } from 'react';

export default function DropdownMenuBasic() {
  const [last, setLast] = useState('nothing yet');

  return (
    <Stack direction="row" align="center" wrap>
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={() => setLast('Rename')}>Rename</DropdownMenuItem>
          <DropdownMenuItem disabled>Duplicate</DropdownMenuItem>
          <DropdownMenuSub label="Export as">
            <DropdownMenuItem onSelect={() => setLast('PDF')}>PDF</DropdownMenuItem>
            <DropdownMenuSub label="Image">
              <DropdownMenuItem onSelect={() => setLast('PNG')}>PNG</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setLast('SVG')}>SVG</DropdownMenuItem>
            </DropdownMenuSub>
          </DropdownMenuSub>
          <DropdownMenuItem asChild>
            <a href="https://github.com/gabiliz/forge-ui">Open on GitHub</a>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem tone="danger" onSelect={() => setLast('Delete')}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Text>Last action: {last}</Text>
    </Stack>
  );
}
