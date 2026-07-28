import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { scheduleConfig } from '../utils/timeUtils.js';
import { buildDayAvailability, buildSlotWindows } from '../utils/slotGenerator.js';
import { toTimeString } from '../utils/timeUtils.js';

const TIMEZONE = scheduleConfig.timezone;
const DATE = '2026-08-12';

const at = (time, date = DATE) =>
  DateTime.fromISO(`${date}T${time}`, { zone: TIMEZONE });

const bookingAt = (time, date = DATE) => {
  const start = at(time, date);
  const end = start.plus({ minutes: scheduleConfig.slotDurationMinutes });

  return {
    id: `booking-${date}-${time}`,
    date,
    startTime: toTimeString(start),
    endTime: toTimeString(end),
    startsAt: start.toUTC().toISO() ?? '',
    endsAt: end.toUTC().toISO() ?? '',
    customerName: 'Test Customer',
    createdAt: new Date().toISOString()
  };
};

const availabilityFor = (options) =>
  buildDayAvailability({
    date: options.date ?? DATE,
    bookings: options.bookings ?? [],
    now: options.now,
    config: scheduleConfig
  });

describe('slot grid generation', () => {
  it('creates 18 half-hour windows between 09:00 and 18:00', () => {
    const windows = buildSlotWindows(DATE, scheduleConfig);

    expect(windows).toHaveLength(18);
    expect(toTimeString(windows[0].start)).toBe('09:00');
    expect(toTimeString(windows.at(-1).start)).toBe('17:30');
    expect(toTimeString(windows.at(-1).end)).toBe('18:00');
  });

  it('never creates a window that ends after the working day', () => {
    const windows = buildSlotWindows(DATE, scheduleConfig);
    const workingEnd = at(scheduleConfig.workingHours.end);

    expect(windows.every((window) => window.end <= workingEnd)).toBe(true);
  });
});

describe('lunch break exclusion', () => {
  const day = availabilityFor({ now: at('00:00') });
  const statusAt = (time) => day.slots.find((slot) => slot.startTime === time)?.status;

  it('excludes both slots fully inside the lunch break', () => {
    expect(statusAt('13:00')).toBe('lunch');
    expect(statusAt('13:30')).toBe('lunch');
  });

  it('keeps the 12:30-13:00 boundary slot available', () => {
    expect(statusAt('12:30')).toBe('available');
  });

  it('keeps the 14:00-14:30 boundary slot available', () => {
    expect(statusAt('14:00')).toBe('available');
  });

  it('reports exactly two lunch slots for the day', () => {
    expect(day.totals.lunch).toBe(2);
  });
});

describe('past slot handling for today', () => {
  const now = at('11:10');
  const day = availabilityFor({ now });

  it('marks every slot starting at or before now as past', () => {
    const pastSlots = day.slots.filter((slot) => slot.status === 'past');

    expect(pastSlots.map((slot) => slot.startTime)).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00'
    ]);
  });

  it('marks the day as today and leaves later slots bookable', () => {
    expect(day.isToday).toBe(true);
    expect(day.slots.find((slot) => slot.startTime === '11:30')?.bookable).toBe(true);
  });

  it('treats a slot starting exactly now as past', () => {
    const boundaryDay = availabilityFor({ now: at('15:00') });

    expect(boundaryDay.slots.find((slot) => slot.startTime === '15:00')?.status).toBe('past');
    expect(boundaryDay.slots.find((slot) => slot.startTime === '15:30')?.status).toBe('available');
  });

  it('keeps every non-lunch slot open for a future date', () => {
    const futureDay = availabilityFor({ now: at('11:10'), date: '2026-08-13' });

    expect(futureDay.isToday).toBe(false);
    expect(futureDay.totals.past).toBe(0);
    expect(futureDay.totals.available).toBe(16);
  });
});

describe('booking exclusion', () => {
  it('marks a booked window as booked and links the booking id', () => {
    const booking = bookingAt('10:00');
    const day = availabilityFor({ now: at('00:00'), bookings: [booking] });
    const slot = day.slots.find((candidate) => candidate.startTime === '10:00');

    expect(slot?.status).toBe('booked');
    expect(slot?.bookable).toBe(false);
    expect(slot?.bookingId).toBe(booking.id);
  });

  it('does not leak bookings from another date', () => {
    const day = availabilityFor({
      now: at('00:00'),
      bookings: [bookingAt('10:00', '2026-08-13')]
    });

    expect(day.totals.booked).toBe(0);
  });

  it('blocks every window an overlapping booking touches', () => {
    const start = at('10:15');
    const overlapping = {
      ...bookingAt('10:00'),
      startTime: '10:15',
      endTime: '10:45',
      startsAt: start.toUTC().toISO() ?? '',
      endsAt: start.plus({ minutes: 30 }).toUTC().toISO() ?? ''
    };

    const day = availabilityFor({ now: at('00:00'), bookings: [overlapping] });
    const statuses = day.slots
      .filter((slot) => ['10:00', '10:30', '11:00'].includes(slot.startTime))
      .map((slot) => slot.status);

    expect(statuses).toEqual(['booked', 'booked', 'available']);
  });

  it('does not block a neighbouring window that only touches the boundary', () => {
    const day = availabilityFor({ now: at('00:00'), bookings: [bookingAt('10:00')] });

    expect(day.slots.find((slot) => slot.startTime === '09:30')?.status).toBe('available');
    expect(day.slots.find((slot) => slot.startTime === '10:30')?.status).toBe('available');
  });

  it('lets the lunch break take precedence over a stale booking record', () => {
    const day = availabilityFor({ now: at('00:00'), bookings: [bookingAt('13:00')] });

    expect(day.slots.find((slot) => slot.startTime === '13:00')?.status).toBe('lunch');
  });
});

describe('daylight independent totals', () => {
  it('always accounts for every generated slot', () => {
    const day = availabilityFor({ now: at('11:10'), bookings: [bookingAt('16:00')] });
    const totalCount = Object.values(day.totals).reduce((sum, value) => sum + value, 0);

    expect(totalCount).toBe(day.slots.length);
    expect(day.slots).toHaveLength(18);
  });
});
