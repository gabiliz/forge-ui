'use client';

import {
  Button,
  Calendar,
  type CalendarDate,
  Combobox,
  TextField,
  type Theme,
  useTheme,
} from '@gabiliz/forge-react';
import { type FormEvent, useState } from 'react';

const themes = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['high-contrast', 'High contrast'],
] as const;

const reviewers = [
  'Ada Lovelace',
  'Alan Turing',
  'Barbara Liskov',
  'Grace Hopper',
  'Margaret Hamilton',
].map((name) => ({ value: name, label: name }));

const toUtc = ({ year, month, day }: CalendarDate) => new Date(Date.UTC(year, month - 1, day));
const isWeekend = (date: CalendarDate) => toUtc(date).getUTCDay() % 6 === 0;
const format = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' });

/** The components working together. `data-theme` on any element changes the theme inside it only. */
export function Showcase() {
  const { resolvedTheme } = useTheme();
  // Follows the page until the visitor picks a theme here.
  const [theme, setTheme] = useState<Theme>();
  const [reviewer, setReviewer] = useState<string | null>('Ada Lovelace');
  const [date, setDate] = useState<CalendarDate | null>(null);
  const [message, setMessage] = useState('');

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!reviewer) setMessage('Choose a reviewer first.');
    else if (!date) setMessage('Choose a day first.');
    else setMessage(`Booked with ${reviewer} on ${format.format(toUtc(date))}.`);
  };

  return (
    <section className="showcase" aria-label="Components in use" data-theme={theme}>
      <fieldset className="segments">
        <legend>Theme of this box</legend>
        {themes.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="showcase-theme"
              checked={(theme ?? resolvedTheme) === value}
              onChange={() => setTheme(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <form className="showcase-form" onSubmit={onSubmit}>
        <div className="showcase-fields">
          <p className="showcase-title">Book a design review</p>
          <Combobox
            label="Reviewer"
            items={reviewers}
            value={reviewer}
            onValueChange={setReviewer}
          />
          <TextField label="Topic" description="Optional." />
          <div className="row">
            <Button type="submit">Book review</Button>
            <Button
              variant="outline"
              onClick={() => {
                setReviewer(null);
                setDate(null);
                setMessage('');
              }}
            >
              Clear
            </Button>
          </div>
          <p role="status" className="showcase-status">
            {message}
          </p>
        </div>
        <Calendar locale="en-US" value={date} onChange={setDate} isDateUnavailable={isWeekend} />
      </form>
    </section>
  );
}
