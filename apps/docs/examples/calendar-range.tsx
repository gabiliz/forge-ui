import { RangeCalendar } from '@gabiliz/forge-react';

export default function CalendarRange() {
  return (
    <RangeCalendar
      locale="pt-BR"
      labels={{ previousMonth: 'Mês anterior', nextMonth: 'Próximo mês' }}
      defaultValue={{
        start: { year: 2027, month: 3, day: 8 },
        end: { year: 2027, month: 3, day: 12 },
      }}
    />
  );
}
