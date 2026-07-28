import { useMemo, useState } from 'react';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Spinner } from '../../components/ui/Spinner';
import type { ScheduleInfo, Slot } from '../../types';
import { addDaysToIsoDate, formatLongDate } from '../../utils/date';
import { BookingForm } from './BookingForm';
import { BookingList } from './BookingList';
import { DateSelector } from './DateSelector';
import { ScheduleSummary } from './ScheduleSummary';
import { SlotGrid } from './SlotGrid';
import { useAppointments } from './useAppointments';

interface SchedulerPageProps {
  schedule: ScheduleInfo;
}

export const SchedulerPage = ({ schedule }: SchedulerPageProps) => {
  const [date, setDate] = useState(schedule.today);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [showPastSlots, setShowPastSlots] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const {
    day,
    book,
    cancel,
    bookingError,
    isBooking,
    resetBookingError,
    cancelError,
    isCancelling
  } = useAppointments(date);

  const availability = day.data?.availability ?? null;
  const bookings = day.data?.bookings ?? [];

  const visibleSlots = useMemo(() => {
    if (!availability) {
      return [];
    }

    return showPastSlots
      ? availability.slots
      : availability.slots.filter((slot) => slot.status !== 'past');
  }, [availability, showPastSlots]);

  const selectedSlot = useMemo(
    () => visibleSlots.find((slot) => slot.id === selectedSlotId) ?? null,
    [visibleSlots, selectedSlotId]
  );

  const maxDate = addDaysToIsoDate(schedule.today, schedule.maxAdvanceBookingDays);

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    setSelectedSlotId(null);
    setConfirmation(null);
    resetBookingError();
  };

  const handleSelect = (slot: Slot) => {
    setSelectedSlotId(slot.id);
    setConfirmation(null);
    resetBookingError();
  };

  const handleBook = async (customerName: string) => {
    if (!selectedSlot) {
      return;
    }

    const booking = await book({
      date: selectedSlot.date,
      startTime: selectedSlot.startTime,
      customerName
    });

    if (booking) {
      setSelectedSlotId(null);
      setConfirmation(`Booked ${booking.startTime} - ${booking.endTime} for ${booking.customerName}.`);
    }
  };

  const handleCancel = async (id: string) => {
    setConfirmation(null);
    setSelectedSlotId(null);
    await cancel(id);
  };

  return (
    <div className="scheduler">
      <Card
        title="Choose a date"
        description={`Availability is calculated on the server in ${schedule.timezone}.`}
        actions={
          <Button variant="secondary" size="sm" onClick={day.reload} isLoading={day.isRefreshing}>
            Refresh
          </Button>
        }
      >
        <DateSelector
          value={date}
          minDate={schedule.today}
          maxDate={maxDate}
          timezone={schedule.timezone}
          disabled={day.isLoading}
          onChange={handleDateChange}
        />
        {availability ? <ScheduleSummary availability={availability} /> : null}
      </Card>

      <Card
        title={formatLongDate(date)}
        description={availability?.isToday ? 'Today - past slots are hidden by default.' : undefined}
        actions={
          availability && availability.totals.past > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setShowPastSlots((value) => !value)}>
              {showPastSlots
                ? 'Hide past slots'
                : `Show ${availability.totals.past} past slot${availability.totals.past === 1 ? '' : 's'}`}
            </Button>
          ) : null
        }
      >
        {day.isLoading ? <Spinner label="Loading availability" /> : null}

        {day.error ? (
          <Alert tone="danger" title={day.error.message}>
            <Button variant="secondary" size="sm" onClick={day.reload}>
              Retry
            </Button>
          </Alert>
        ) : null}

        {confirmation ? (
          <Alert tone="success" title={confirmation} onDismiss={() => setConfirmation(null)} />
        ) : null}

        {availability && !day.isLoading ? (
          <>
            <div className="legend">
              <Badge tone="success">Available</Badge>
              <Badge tone="danger">Booked</Badge>
              <Badge tone="warning">Lunch break</Badge>
              <Badge tone="muted">Past</Badge>
            </div>
            <SlotGrid
              slots={visibleSlots}
              selectedSlotId={selectedSlotId}
              onSelect={handleSelect}
            />
          </>
        ) : null}
      </Card>

      <div className="scheduler__side">
        <Card title="Book a slot">
          <BookingForm
            slot={selectedSlot}
            isPending={isBooking}
            error={bookingError}
            onSubmit={handleBook}
            onClearSelection={() => setSelectedSlotId(null)}
            onDismissError={resetBookingError}
          />
        </Card>

        <Card title="Bookings for this date">
          {cancelError ? <Alert tone="danger" title={cancelError.message} /> : null}
          <BookingList
            bookings={bookings}
            isCancelling={isCancelling}
            onCancel={handleCancel}
          />
        </Card>
      </div>
    </div>
  );
};
