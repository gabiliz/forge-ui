'use client';

import { Textarea } from '@gabiliz/forge-react';

export default function TextareaBasic() {
  return (
    <div className="narrow">
      <Textarea label="Release notes" description="Shown in the pull request." autoGrow required />
    </div>
  );
}
