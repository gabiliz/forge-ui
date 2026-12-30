import { type ReactNode, useId } from 'react';

interface ChoicesProps<T> {
  legend: string;
  options: readonly T[];
  getName: (option: T) => string;
  /** Undefined when the current values match none of them. */
  active: T | undefined;
  onPick: (option: T) => void;
  /** A picture of the option. It is decorative: the name says what it is. */
  picture: (option: T) => ReactNode;
  detail?: (option: T) => string;
  /** Smaller cards, for a few options in one row. */
  compact?: boolean;
}

/** Cards with a picture, one of them chosen. They are native radio buttons, so arrow keys work. */
export function Choices<T>({
  legend,
  options,
  getName,
  active,
  onPick,
  picture,
  detail,
  compact,
}: ChoicesProps<T>) {
  const name = useId();
  return (
    <fieldset className="choices" data-compact={compact || undefined}>
      <legend className="visually-hidden">{legend}</legend>
      {options.map((option) => (
        <label key={getName(option)} className="choice">
          <input
            type="radio"
            name={name}
            checked={option === active}
            onChange={() => onPick(option)}
          />
          <span aria-hidden="true" className="choice-picture">
            {picture(option)}
          </span>
          <span className="choice-name">{getName(option)}</span>
          {detail && <span className="hint">{detail(option)}</span>}
        </label>
      ))}
    </fieldset>
  );
}

interface SegmentsProps<T extends string> {
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** A few short options in one row, for switching between views. */
export function Segments<T extends string>({ legend, options, value, onChange }: SegmentsProps<T>) {
  const name = useId();
  return (
    <fieldset className="segments">
      <legend className="visually-hidden">{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className="segment">
          <input
            type="radio"
            name={name}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
