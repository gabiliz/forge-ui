'use client';

import { Button, Progress } from '@gabiliz/forge-react';
import { useState } from 'react';

export default function ProgressBasic() {
  const [done, setDone] = useState(3);
  return (
    <div className="narrow">
      <Progress label={`Uploaded ${done} of 10 photos`} value={done} max={10} />
      <Button variant="outline" onClick={() => setDone((done + 1) % 11)}>
        Upload one more
      </Button>
      <Progress label="Preparing the download" />
    </div>
  );
}
