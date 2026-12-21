'use client';

import { type CalendarDate, DatePicker, toISODate } from '@gabiliz/forge-react';
import { useState } from 'react';

const isWeekend = ({ year, month, day }: CalendarDate) =>
  [0, 6].includes(new Date(Date.UTC(year, month - 1, day)).getUTCDay());

export default function DatePickerBasic() {
  const [date, setDate] = useState<CalendarDate | null>(null);
  return (
    <div className="narrow">
      <DatePicker
        label="Appointment"
        description="Weekdays only."
        isDateUnavailable={isWeekend}
        value={date}
        onChange={setDate}
      />
      <p>Submitted value: {date ? toISODate(date) : 'none'}</p>
    </div>
  );
}
