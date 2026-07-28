import { DateTime } from 'luxon';
import {
  ValidationError,
  parseDateInZone,
  applyTimeToDate,
  intervalsOverlap,
  toDateString,
  toTimeString,
  toIso,
  formatSlotLabel,
  isSameDay
} from './timeUtils.js';

export const assertDateWithinBookingWindow = (date, now, config) => {
  const day = parseDateInZone(date, config.timezone);
  const today = now.setZone(config.timezone).startOf('day');
  const lastAllowedDay = today.plus({ days: config.maxAdvanceBookingDays });

  if (day < today) {
    throw new ValidationError('Date is in the past', {
      date,
      earliestAllowedDate: toDateString(today),
      timezone: config.timezone
    });
  }

  if (day > lastAllowedDay) {
    throw new ValidationError(
      `Date is more than ${config.maxAdvanceBookingDays} days ahead`,
      {
        date,
        latestAllowedDate: toDateString(lastAllowedDay),
        timezone: config.timezone
      }
    );
  }

  return day;
};

export const buildSlotWindows = (date, config) => {
  const day = parseDateInZone(date, config.timezone);
  const workingStart = applyTimeToDate(day, config.workingHours.start, config.timezone);
  const workingEnd = applyTimeToDate(day, config.workingHours.end, config.timezone);

  if (workingEnd <= workingStart) {
    throw new ValidationError('Working hours are misconfigured', {
      workingHours: config.workingHours
    });
  }

  const windows = [];
  let cursor = workingStart;

  while (cursor < workingEnd) {
    const end = cursor.plus({ minutes: config.slotDurationMinutes });

    if (end > workingEnd) {
      break;
    }

    windows.push({ start: cursor, end });
    cursor = end;
  }

  return windows;
};

export const findSlotWindow = (date, startTime, config) =>
  buildSlotWindows(date, config).find((window) => toTimeString(window.start) === startTime);

const overlapsLunch = (window, day, config) => {
  const lunchStart = applyTimeToDate(day, config.lunchBreak.start, config.timezone);
  const lunchEnd = applyTimeToDate(day, config.lunchBreak.end, config.timezone);

  return intervalsOverlap(window.start, window.end, lunchStart, lunchEnd);
};

const findOverlappingBooking = (window, bookings, timezone) =>
  bookings.find((booking) => {
    const bookingStart = DateTime.fromISO(booking.startsAt, { zone: timezone });
    const bookingEnd = DateTime.fromISO(booking.endsAt, { zone: timezone });

    return intervalsOverlap(window.start, window.end, bookingStart, bookingEnd);
  });

export const resolveSlotStatus = ({ window, day, now, booking, config }) => {
  if (overlapsLunch(window, day, config)) {
    return 'lunch';
  }

  if (window.start <= now) {
    return 'past';
  }

  if (booking) {
    return 'booked';
  }

  return 'available';
};

const emptyTotals = () => ({
  available: 0,
  booked: 0,
  lunch: 0,
  past: 0
});

export const buildDayAvailability = ({ date, bookings, now, config }) => {
  const day = parseDateInZone(date, config.timezone);
  const normalizedDate = toDateString(day);
  const dayBookings = bookings.filter((booking) => booking.date === normalizedDate);
  const totals = emptyTotals();

  const slots = buildSlotWindows(normalizedDate, config).map((window) => {
    const booking = findOverlappingBooking(window, dayBookings, config.timezone);
    const status = resolveSlotStatus({ window, day, now, booking, config });

    totals[status] += 1;

    return {
      id: `${normalizedDate}T${toTimeString(window.start)}`,
      date: normalizedDate,
      startTime: toTimeString(window.start),
      endTime: toTimeString(window.end),
      startsAt: toIso(window.start),
      endsAt: toIso(window.end),
      label: formatSlotLabel(window.start, window.end),
      status,
      bookable: status === 'available',
      bookingId: booking?.id ?? null
    };
  });

  return {
    date: normalizedDate,
    timezone: config.timezone,
    slotDurationMinutes: config.slotDurationMinutes,
    workingHours: { start: config.workingHours.start, end: config.workingHours.end },
    lunchBreak: { start: config.lunchBreak.start, end: config.lunchBreak.end },
    generatedAt: toIso(now),
    isToday: isSameDay(day, now),
    totals,
    slots
  };
};
