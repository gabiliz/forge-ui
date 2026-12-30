'use client';

import { Slider } from '@gabiliz/forge-react';
import { useState } from 'react';

export default function SliderBasic() {
  const [volume, setVolume] = useState(40);
  return (
    <div className="narrow">
      <Slider
        label="Volume"
        description={volume === 0 ? 'Muted.' : 'Of the notification sound.'}
        step={5}
        value={volume}
        onValueChange={setVolume}
        formatValue={(value) => `${value}%`}
      />
    </div>
  );
}
