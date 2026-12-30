'use client';

import { Badge, Stack, VisuallyHidden } from '@gabiliz/forge-react';

export default function BadgeBasic() {
  return (
    <Stack direction="row" wrap gap={2}>
      <Badge>Draft</Badge>
      <Badge tone="success">Published</Badge>
      <Badge tone="warning">Expiring</Badge>
      <Badge tone="danger">
        3<VisuallyHidden> failed checks</VisuallyHidden>
      </Badge>
    </Stack>
  );
}
