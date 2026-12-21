import { DateRangePicker } from '@gabiliz/forge-react';

export default function DateRange() {
  return (
    <div className="narrow">
      <DateRangePicker label="Trip" startName="from" endName="to" />
    </div>
  );
}
