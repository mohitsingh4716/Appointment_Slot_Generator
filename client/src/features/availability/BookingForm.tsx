import { useEffect, useState, type FormEvent } from 'react';
import type { ApiError } from '../../api/ApiError';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Field } from '../../components/ui/Field';
import type { Slot } from '../../types';

interface BookingFormProps {
  slot: Slot | null;
  isPending: boolean;
  error: ApiError | null;
  onSubmit: (customerName: string) => void;
  onClearSelection: () => void;
  onDismissError: () => void;
}

const MAX_NAME_LENGTH = 60;
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u;

const validateName = (value: string): string | null => {
  const trimmed = value.trim();

  if (trimmed.length < 2) {
    return 'Enter at least 2 characters.';
  }

  if (trimmed.length > MAX_NAME_LENGTH) {
    return `Keep the name under ${MAX_NAME_LENGTH} characters.`;
  }

  if (!NAME_PATTERN.test(trimmed)) {
    return 'Use letters, spaces, apostrophes, dots or hyphens only.';
  }

  return null;
};

export const BookingForm = ({
  slot,
  isPending,
  error,
  onSubmit,
  onClearSelection,
  onDismissError
}: BookingFormProps) => {
  const [customerName, setCustomerName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setLocalError(null);
  }, [slot?.id]);

  if (!slot) {
    return (
      <EmptyState
        title="No slot selected"
        description="Pick an available slot from the grid to start a booking."
      />
    );
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validationMessage = validateName(customerName);

    if (validationMessage) {
      setLocalError(validationMessage);
      return;
    }

    setLocalError(null);
    onSubmit(customerName.trim());
  };

  const serverFieldIssue = error?.fieldIssues.find((issue) => issue.field === 'customerName');

  return (
    <form className="booking-form" onSubmit={handleSubmit} noValidate>
      <div className="booking-form__slot">
        <span className="booking-form__slot-label">Selected slot</span>
        <strong className="booking-form__slot-value">{slot.label}</strong>
        <span className="booking-form__slot-date">{slot.date}</span>
      </div>

      <Field
        id="customer-name"
        label="Customer name"
        hint="Shown against the booking in the day list."
        error={localError ?? serverFieldIssue?.message}
      >
        <input
          id="customer-name"
          className="input"
          type="text"
          value={customerName}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="name"
          placeholder="e.g. Asha Menon"
          disabled={isPending}
          onChange={(event) => setCustomerName(event.target.value)}
        />
      </Field>

      {error && !serverFieldIssue ? (
        <Alert
          tone={error.isRecoverable ? 'warning' : 'danger'}
          title={error.message}
          onDismiss={onDismissError}
        >
          {error.isRecoverable ? (
            <p>The grid has been refreshed. Choose another slot and try again.</p>
          ) : null}
        </Alert>
      ) : null}

      <div className="booking-form__actions">
        <Button type="submit" isLoading={isPending}>
          Confirm booking
        </Button>
        <Button variant="ghost" onClick={onClearSelection} disabled={isPending}>
          Clear
        </Button>
      </div>
    </form>
  );
};
