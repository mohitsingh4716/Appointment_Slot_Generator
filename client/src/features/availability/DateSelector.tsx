import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { addDaysToIsoDate, formatLongDate } from '../../utils/date';

interface DateSelectorProps {
  value: string;
  minDate: string;
  maxDate: string;
  timezone: string;
  disabled?: boolean;
  onChange: (date: string) => void;
}

export const DateSelector = ({
  value,
  minDate,
  maxDate,
  timezone,
  disabled = false,
  onChange
}: DateSelectorProps) => {
  const previousDate = addDaysToIsoDate(value, -1);
  const nextDate = addDaysToIsoDate(value, 1);

  return (
    <div className="date-selector">
      <Field
        id="appointment-date"
        label="Appointment date"
        hint={`${formatLongDate(value)} - ${timezone}`}
      >
        <div className="date-selector__controls">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onChange(previousDate)}
            disabled={disabled || previousDate < minDate}
            aria-label="Previous day"
          >
            &lsaquo;
          </Button>
          <input
            id="appointment-date"
            className="input date-selector__input"
            type="date"
            value={value}
            min={minDate}
            max={maxDate}
            disabled={disabled}
            aria-describedby="appointment-date-hint"
            onChange={(event) => onChange(event.target.value)}
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onChange(nextDate)}
            disabled={disabled || nextDate > maxDate}
            aria-label="Next day"
          >
            &rsaquo;
          </Button>
        </div>
      </Field>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onChange(minDate)}
        disabled={disabled || value === minDate}
      >
        Jump to today
      </Button>
    </div>
  );
};
