'use client';

import { Combobox, type LoadItems } from '@gabiliz/forge-react';

const people = [
  'Ada Lovelace',
  'Alan Turing',
  'Barbara Liskov',
  'Grace Hopper',
  'Margaret Hamilton',
];

// Stands in for fetch(`/api/people?q=${query}`, { signal }).
const searchPeople: LoadItems = (query, { signal }) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const matches = people.filter((name) => name.toLowerCase().includes(query.toLowerCase()));
      resolve(matches.map((name) => ({ value: name, label: name })));
    }, 500);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

export default function ComboboxAsync() {
  return (
    <div className="narrow">
      <Combobox label="Assignee" loadItems={searchPeople} />
    </div>
  );
}
