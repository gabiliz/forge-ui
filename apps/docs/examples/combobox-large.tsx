import { Combobox } from '@gabiliz/forge-react';

const parts = Array.from({ length: 10_000 }, (_, i) => ({
  value: `part-${i}`,
  label: `Part ${String(i).padStart(5, '0')}`,
}));

export default function ComboboxLarge() {
  return (
    <div className="narrow">
      <Combobox label="Part number" items={parts} />
    </div>
  );
}
