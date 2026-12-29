'use client';

import { useControllableState, useFocusTrap, useOutsidePointerDown } from '@gabiliz/forge-hooks';
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react';
import { useLeaving } from '../../primitives/presence.js';
import { RequiredInput } from '../../primitives/required-input.js';
import { useAnchoredPosition } from '../../primitives/use-anchored-position.js';
import { useLocale } from '../../primitives/use-environment.js';
import { Button } from '../button/button.js';
import {
  Calendar,
  type CalendarBaseProps,
  type CalendarLabels,
  RangeCalendar,
} from '../calendar/calendar.js';
import {
  type CalendarDate,
  type DateRange,
  formatDate,
  formatRange,
  toISODate,
} from '../calendar/date-utils.js';
import fieldStyles from '../text-field/text-field.module.css';
import styles from './date-picker.module.css';

export interface DatePickerLabels extends CalendarLabels {
  /** Name of the popup with the calendar. */
  dialog?: string;
  /** The button that removes the value. Shown when the field is not required. */
  clear?: string;
  /** Announced with the field when it is required. */
  required?: string;
}

interface PickerFieldProps {
  label: ReactNode;
  description?: ReactNode | undefined;
  error?: ReactNode | undefined;
  required?: boolean | undefined;
  disabled?: boolean | undefined;
  placeholder: string;
  /** Formatted value, or null when empty. */
  display: string | null;
  dialogLabel: string;
  labels: DatePickerLabels | undefined;
  onClear: () => void;
  className?: string | undefined;
  hiddenInputs: ReactNode;
  children: (close: () => void) => ReactNode;
}

/**
 * Shared shell: a labelled trigger button and a popup dialog holding the calendar.
 * The popup traps focus, closes on Escape or an outside click, and returns focus to the trigger.
 * The clear button is in the popup, so the field stays one tab stop, and the focus goes back to the
 * trigger, whose name then says that the field is empty.
 */
function PickerField({
  label,
  description,
  error,
  required,
  disabled,
  placeholder,
  display,
  dialogLabel,
  labels,
  onClear,
  className,
  hiddenInputs,
  children,
}: PickerFieldProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  // `aria-required` is not allowed on a button, so the description says it.
  const requiredId = required ? `${id}-required` : undefined;
  const [isOpen, setOpen] = useState(false);
  const open = !useLeaving() && isOpen;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const { setAnchor, setPopup, popupStyle } = useAnchoredPosition({ open });

  const close = () => setOpen(false);
  useFocusTrap(popupRef, { enabled: open });
  useOutsidePointerDown([popupRef, triggerRef], close, open);

  const onPopupKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      // Keep an enclosing Dialog open.
      event.stopPropagation();
      close();
    }
  };

  return (
    <div className={className ? `${fieldStyles.field} ${className}` : fieldStyles.field}>
      <span id={labelId} className={fieldStyles.label}>
        {label}
        {required && (
          <span aria-hidden="true" className={fieldStyles.required}>
            *
          </span>
        )}
      </span>
      {description && (
        <p id={descriptionId} className={fieldStyles.description}>
          {description}
        </p>
      )}
      {requiredId && (
        <span id={requiredId} hidden>
          {labels?.required ?? 'Required'}
        </span>
      )}
      <div className={styles.control}>
        <button
          ref={(node) => {
            triggerRef.current = node;
            setAnchor(node);
          }}
          type="button"
          // Name = label + current value, so screen readers hear "Due date, Monday, March 1, 2027".
          aria-labelledby={`${labelId} ${valueId}`}
          aria-describedby={
            [requiredId, descriptionId, errorId].filter(Boolean).join(' ') || undefined
          }
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={error ? true : undefined}
          disabled={disabled}
          className={`${fieldStyles.input} ${styles.trigger}`}
          onClick={(event) => {
            // Safari does not focus a button on click, and focus has to come back here.
            event.currentTarget.focus();
            setOpen((value) => !value);
          }}
        >
          <span id={valueId} className={display ? undefined : styles.placeholder}>
            {display ?? placeholder}
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            width="16"
            height="16"
            className={styles.icon}
          >
            <rect x="2" y="3" width="12" height="11" rx="1.5" fill="none" stroke="currentColor" />
            <path d="M2 6.5h12M5 1.5v3M11 1.5v3" stroke="currentColor" />
          </svg>
        </button>
        {required && <RequiredInput value={display} disabled={disabled} fieldRef={triggerRef} />}
      </div>
      {hiddenInputs}
      {open && (
        // biome-ignore lint/a11y/noNoninteractiveElementInteractions: a dialog closes on Escape (APG).
        <div
          ref={(node) => {
            popupRef.current = node;
            setPopup(node);
          }}
          role="dialog"
          aria-label={dialogLabel}
          tabIndex={-1}
          style={popupStyle}
          className={styles.popup}
          onKeyDown={onPopupKeyDown}
        >
          {children(close)}
          {display && !required && (
            <div className={styles.footer}>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  onClear();
                  close();
                }}
              >
                {labels?.clear ?? 'Clear'}
              </Button>
            </div>
          )}
        </div>
      )}
      {error && (
        <p id={errorId} className={fieldStyles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

interface PickerBaseProps extends Omit<CalendarBaseProps, 'autoFocus' | 'className' | 'labels'> {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  /** How the selected value is displayed on the trigger. */
  formatOptions?: Intl.DateTimeFormatOptions;
  /** Replaces the built-in English text. */
  labels?: DatePickerLabels;
  className?: string;
}

export interface DatePickerProps extends PickerBaseProps {
  /** Submits the date as `YYYY-MM-DD` through a hidden input. */
  name?: string;
  value?: CalendarDate | null;
  defaultValue?: CalendarDate | null;
  onChange?: (date: CalendarDate | null) => void;
}

/**
 * Date field with a calendar popup. WAI-ARIA APG pattern: Date Picker Dialog
 * (https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/).
 * The popup is a non-modal dialog: it traps focus, but the page is not made inert.
 */
export function DatePicker({
  label,
  description,
  error,
  required,
  disabled,
  placeholder = 'Select a date',
  formatOptions = { dateStyle: 'medium' },
  className,
  name,
  value: valueProp,
  defaultValue = null,
  onChange,
  ...calendarProps
}: DatePickerProps) {
  const [value, setValue] = useControllableState({
    value: valueProp,
    defaultValue,
    onChange,
    name: 'DatePicker',
  });
  const locale = useLocale(calendarProps.locale);
  return (
    <PickerField
      label={label}
      description={description}
      error={error}
      required={required}
      disabled={disabled}
      placeholder={placeholder}
      className={className}
      display={value ? formatDate(value, locale, formatOptions) : null}
      dialogLabel={calendarProps.labels?.dialog ?? 'Choose date'}
      labels={calendarProps.labels}
      onClear={() => setValue(null)}
      hiddenInputs={
        name && (
          <input
            type="hidden"
            name={name}
            value={value ? toISODate(value) : ''}
            disabled={disabled}
          />
        )
      }
    >
      {(close) => (
        <Calendar
          {...calendarProps}
          autoFocus
          value={value}
          onChange={(date) => {
            setValue(date);
            close();
          }}
        />
      )}
    </PickerField>
  );
}

export interface DateRangePickerProps extends PickerBaseProps {
  /** Submit start and end as `YYYY-MM-DD` through hidden inputs with these names. */
  startName?: string;
  endName?: string;
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  onChange?: (range: DateRange | null) => void;
}

/** Range variant: pick the start and end in one popup; it closes when the range is complete. */
export function DateRangePicker({
  label,
  description,
  error,
  required,
  disabled,
  placeholder = 'Select dates',
  formatOptions = { dateStyle: 'medium' },
  className,
  startName,
  endName,
  value: valueProp,
  defaultValue = null,
  onChange,
  ...calendarProps
}: DateRangePickerProps) {
  const [value, setValue] = useControllableState({
    value: valueProp,
    defaultValue,
    onChange,
    name: 'DateRangePicker',
  });
  const locale = useLocale(calendarProps.locale);
  return (
    <PickerField
      label={label}
      description={description}
      error={error}
      required={required}
      disabled={disabled}
      placeholder={placeholder}
      className={className}
      display={value ? formatRange(value, locale, formatOptions) : null}
      dialogLabel={calendarProps.labels?.dialog ?? 'Choose date range'}
      labels={calendarProps.labels}
      onClear={() => setValue(null)}
      hiddenInputs={
        <>
          {startName && (
            <input
              type="hidden"
              name={startName}
              value={value ? toISODate(value.start) : ''}
              disabled={disabled}
            />
          )}
          {endName && (
            <input
              type="hidden"
              name={endName}
              value={value ? toISODate(value.end) : ''}
              disabled={disabled}
            />
          )}
        </>
      }
    >
      {(close) => (
        <RangeCalendar
          {...calendarProps}
          autoFocus
          value={value}
          onChange={(range) => {
            setValue(range);
            close();
          }}
        />
      )}
    </PickerField>
  );
}
