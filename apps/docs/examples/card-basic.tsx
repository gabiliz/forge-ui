'use client';

import { Card, Stack, Text } from '@gabiliz/forge-react';

export default function CardBasic() {
  return (
    <Stack>
      {(['outline', 'elevated'] as const).map((variant) => (
        <Card key={variant} as="article" variant={variant}>
          <Text as="p" weight="bold">
            <a href="#card">Read about the {variant} card</a>
          </Text>
          <Text as="p" tone="muted">
            The link in the title is what people follow.
          </Text>
        </Card>
      ))}
    </Stack>
  );
}
