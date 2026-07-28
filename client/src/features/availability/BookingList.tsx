import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import type { Booking } from '../../types';
import { formatTimeRange } from '../../utils/date';

interface BookingListProps {
  bookings: Booking[];
  isCancelling: boolean;
  onCancel: (id: string) => void;
}

export const BookingList = ({ bookings, isCancelling, onCancel }: BookingListProps) => {
  if (bookings.length === 0) {
    return <EmptyState title="No bookings yet" description="Confirmed bookings appear here." />;
  }

  return (
    <ul className="booking-list">
      {bookings.map((booking) => (
        <li key={booking.id} className="booking-list__item">
          <div className="booking-list__details">
            <strong className="booking-list__time">
              {formatTimeRange(booking.startTime, booking.endTime)}
            </strong>
            <span className="booking-list__customer">{booking.customerName}</span>
          </div>
          <Button
            variant="danger"
            size="sm"
            disabled={isCancelling}
            onClick={() => onCancel(booking.id)}
          >
            Cancel
          </Button>
        </li>
      ))}
    </ul>
  );
};
