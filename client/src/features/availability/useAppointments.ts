import { useCallback } from 'react';
import { appointmentsApi, type CreateBookingInput } from '../../api/appointmentsApi';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useMutation } from '../../hooks/useMutation';
import type { Booking, DayAvailability } from '../../types';

export interface DaySchedule {
  availability: DayAvailability;
  bookings: Booking[];
}

export const useAppointments = (date: string) => {
  const loadDay = useCallback(
    async (signal: AbortSignal): Promise<DaySchedule> => {
      const [availability, bookings] = await Promise.all([
        appointmentsApi.getAvailability(date, signal),
        appointmentsApi.getBookings(date, signal)
      ]);

      return { availability, bookings };
    },
    [date]
  );

  const day = useAsyncResource(loadDay, { key: date, enabled: date.length > 0 });

  const createBooking = useMutation<CreateBookingInput, Booking>(appointmentsApi.createBooking);
  const cancelBooking = useMutation<string, void>(appointmentsApi.cancelBooking);

  const { reload } = day;
  const { mutate: runCreate } = createBooking;
  const { mutate: runCancel } = cancelBooking;

  const book = useCallback(
    async (input: CreateBookingInput): Promise<Booking | null> => {
      const result = await runCreate(input);

      if (result.ok || result.error.isRecoverable) {
        reload();
      }

      return result.ok ? result.data : null;
    },
    [runCreate, reload]
  );

  const cancel = useCallback(
    async (id: string) => {
      await runCancel(id);
      reload();
    },
    [runCancel, reload]
  );

  return {
    day,
    book,
    cancel,
    bookingError: createBooking.error,
    isBooking: createBooking.isPending,
    resetBookingError: createBooking.reset,
    cancelError: cancelBooking.error,
    isCancelling: cancelBooking.isPending
  };
};
