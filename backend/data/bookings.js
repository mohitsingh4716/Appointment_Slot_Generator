import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import { intervalsOverlap } from '../utils/timeUtils.js';

const toDateTime = (value) => DateTime.fromISO(value, { setZone: true });

const materialize = (input) => ({
  id: randomUUID(),
  date: input.date,
  startTime: input.startTime,
  endTime: input.endTime,
  startsAt: input.startsAt,
  endsAt: input.endsAt,
  customerName: input.customerName,
  createdAt: new Date().toISOString()
});

export const createInMemoryBookingRepository = (seed = []) => {
  const bookings = new Map();

  const findOverlapping = (input) => {
    const candidateStart = toDateTime(input.startsAt);
    const candidateEnd = toDateTime(input.endsAt);

    for (const booking of bookings.values()) {
      if (booking.date !== input.date) {
        continue;
      }

      if (
        intervalsOverlap(
          candidateStart,
          candidateEnd,
          toDateTime(booking.startsAt),
          toDateTime(booking.endsAt)
        )
      ) {
        return booking;
      }
    }

    return undefined;
  };

  const repository = {
    listByDate: (date) =>
      Array.from(bookings.values())
        .filter((booking) => booking.date === date)
        .sort((left, right) => left.startsAt.localeCompare(right.startsAt)),

    findById: (id) => bookings.get(id),

    findOverlapping,

    createIfFree: (input) => {
      const conflict = findOverlapping(input);

      if (conflict) {
        return { ok: false, conflict };
      }

      const booking = materialize(input);
      bookings.set(booking.id, booking);

      return { ok: true, booking };
    },

    remove: (id) => bookings.delete(id),

    reset: (nextSeed = []) => {
      bookings.clear();

      for (const entry of nextSeed) {
        const booking = materialize(entry);
        bookings.set(booking.id, booking);
      }
    }
  };

  repository.reset(seed);

  return repository;
};
