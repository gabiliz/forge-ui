import { Button } from '@gabiliz/forge-react';
import Link from 'next/link';

export default function ButtonLink() {
  return (
    <Button asChild variant="outline">
      <Link href="/getting-started">Get started</Link>
    </Button>
  );
}
