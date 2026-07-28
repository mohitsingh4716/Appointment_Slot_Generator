import { DateTime } from 'luxon';

// Schedule configuration parameters
export const scheduleConfig = {
  timezone: 'Asia/Kolkata',
  slotDurationMinutes: 30,
  workingHours: { start: '09:00', end: '18:00' },
  lunchBreak: { start: '13:00', end: '14:00' },
  maxAdvanceBookingDays: 90,
  maxCustomerNameLength: 60
};

// Centralized Application Errors
export class AppError extends Error {
  constructor(message, statusCode, code, details) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message, details) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class NotFoundError extends AppError {
  constructor(message, details) {
    super(message, 404, 'NOT_FOUND', details);
  }
}

export class SlotNotBookableError extends AppError {
  constructor(message, details) {
    super(message, 422, 'SLOT_NOT_BOOKABLE', details);
  }
}

export class BookingConflictError extends AppError {
  constructor(message, details) {
    super(message, 409, 'BOOKING_CONFLICT', details);
  }
}

export const isAppError = (error) =>
  error instanceof AppError && error.isOperational;

// Date/Time Formats
export const DATE_FORMAT = 'yyyy-MM-dd';
export const TIME_FORMAT = 'HH:mm';

// Date/Time helper functions
export const parseDateInZone = (date, timezone) => {
  const parsed = DateTime.fromFormat(date, DATE_FORMAT, { zone: timezone });

  if (!parsed.isValid) {
    throw new ValidationError('Date must be a real calendar date in YYYY-MM-DD format', {
      date,
      reason: parsed.invalidReason
    });
  }

  return parsed.startOf('day');
};

export const applyTimeToDate = (day, time, timezone) => {
  const [hourPart, minutePart] = time.split(':');
  const hour = Number(hourPart);
  const minute = Number(minutePart);

  if (!Number.isInteger(hour) || !Number.isInteger(minute)) {
    throw new ValidationError('Time must be in HH:mm format', { time });
  }

  const result = day.setZone(timezone).set({ hour, minute, second: 0, millisecond: 0 });

  if (!result.isValid) {
    throw new ValidationError('Time could not be resolved in the configured timezone', {
      time,
      timezone
    });
  }

  return result;
};

export const nowInZone = (timezone) => DateTime.now().setZone(timezone);

export const toTimeString = (value) => value.toFormat(TIME_FORMAT);

export const toDateString = (value) => value.toFormat(DATE_FORMAT);

export const toIso = (value) => value.toUTC().toISO() ?? '';

export const formatSlotLabel = (start, end) =>
  `${start.toFormat('h:mm a')} - ${end.toFormat('h:mm a')}`;

export const intervalsOverlap = (
  firstStart,
  firstEnd,
  secondStart,
  secondEnd
) => firstStart < secondEnd && secondStart < firstEnd;

export const isSameDay = (left, right) =>
  left.hasSame(right, 'day') && left.hasSame(right, 'month') && left.hasSame(right, 'year');

// Simple Structured JSON Logger
const isSilent = () => process.env.LOG_SILENT === 'true';

const emitLog = (level, message, context) => {
  if (isSilent()) return;

  const entry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(context ?? {})
  };

  const serialized = JSON.stringify(entry);

  if (level === 'error') {
    process.stderr.write(`${serialized}\n`);
  } else {
    process.stdout.write(`${serialized}\n`);
  }
};

export const logger = {
  info: (message, context) => emitLog('info', message, context),
  warn: (message, context) => emitLog('warn', message, context),
  error: (message, context) => emitLog('error', message, context)
};

