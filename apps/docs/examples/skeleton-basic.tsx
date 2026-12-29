'use client';

import { Button, Skeleton } from '@gabiliz/forge-react';
import { useState } from 'react';

export default function SkeletonBasic() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="narrow">
      <Button variant="outline" onClick={() => setLoading(!loading)}>
        {loading ? 'Finish loading' : 'Load again'}
      </Button>
      {/* The status stays in the page, so its new text is announced. */}
      <p role="status">{loading ? 'Loading the article…' : 'Article loaded.'}</p>
      <section aria-label="Article" aria-busy={loading}>
        {loading ? (
          <>
            <Skeleton shape="block" />
            <Skeleton lines={3} />
          </>
        ) : (
          <p>Tokens give each color a job, so a theme can change all of them at once.</p>
        )}
      </section>
    </div>
  );
}
