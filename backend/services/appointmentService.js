import {
  parseDateInZone,
  toDateString,
  NotFoundError,
  SlotNotBookableError,
  BookingConflictError
} from '../utils/timeUtils.js';
import {
  assertDateWithinBookingWindow,
  buildDayAvailability
} from '../utils/slotGenerator.js';

export const createAppointmentService = ({ repository, config, clock }) => {
  const getDayAvailability = (date) => {
    const now = clock();
    const day = assertDateWithinBookingWindow(date, now, config);
    const normalizedDate = toDateString(day);

    return buildDayAvailability({
      date: normalizedDate,
      bookings: repository.listByDate(normalizedDate),
      now,
      config
    });
  };

  const listBookingsByDate = (date) => {
    const parsed = parseDateInZone(date, config.timezone);
    return repository.listByDate(toDateString(parsed));
  };

  const createBooking = ({ date, startTime, customerName }) => {
    const day = getDayAvailability(date);
    const slot = day.slots.find((candidate) => candidate.startTime === startTime);

    if (!slot) {
      throw new SlotNotBookableError('Requested time is not a valid slot start', {
        date: day.date,
        startTime,
        slotDurationMinutes: config.slotDurationMinutes,
        workingHours: day.workingHours
      });
    }

    if (slot.status === 'booked') {
      throw new BookingConflictError('Slot is already booked', {
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime
      });
    }

    if (!slot.bookable) {
      const reasons = {
        lunch: 'Slot falls inside the lunch break',
        past: 'Slot has already started or is in the past'
      };
      throw new SlotNotBookableError(
        reasons[slot.status] ?? 'Slot is not bookable',
        { date: slot.date, startTime: slot.startTime, status: slot.status }
      );
    }

    const result = repository.createIfFree({
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      customerName
    });

    if (!result.ok) {
      throw new BookingConflictError('Slot was booked by someone else', {
        date: result.conflict.date,
        startTime: result.conflict.startTime,
        endTime: result.conflict.endTime
      });
    }

    return result.booking;
  };

  const cancelBooking = (id) => {
    if (!repository.remove(id)) {
      throw new NotFoundError('Booking not found', { id });
    }
  };

  return {
    getDayAvailability,
    listBookingsByDate,
    createBooking,
    cancelBooking
  };
};
