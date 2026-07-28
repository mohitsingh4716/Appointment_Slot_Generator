import { z } from 'zod';
import {
  ValidationError,
  scheduleConfig,
  nowInZone,
  toDateString
} from '../utils/timeUtils.js';

// Request Validation schemas
const dateField = z
  .string({ required_error: 'date is required' })
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must use the YYYY-MM-DD format');

const timeField = z
  .string({ required_error: 'startTime is required' })
  .trim()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'startTime must use the 24-hour HH:mm format');

const customerNameField = z
  .string({ required_error: 'customerName is required' })
  .trim()
  .min(2, 'customerName must be at least 2 characters')
  .max(
    scheduleConfig.maxCustomerNameLength,
    `customerName must be at most ${scheduleConfig.maxCustomerNameLength} characters`
  )
  .regex(/^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u, 'customerName contains unsupported characters');

const availabilityQuerySchema = z.object({
  date: dateField
});

const bookingsQuerySchema = z.object({
  date: dateField
});

const createBookingSchema = z.object({
  date: dateField,
  startTime: timeField,
  customerName: customerNameField
});

const bookingIdParamSchema = z.object({
  id: z.string().uuid('id must be a valid booking identifier')
});

const formatIssues = (error) =>
  error.issues.map((issue) => ({
    field: issue.path.join('.') || '(root)',
    message: issue.message
  }));

const parseWithSchema = (schema, value, source) => {
  const result = schema.safeParse(value);

  if (!result.success) {
    throw new ValidationError(`Invalid request ${source}`, formatIssues(result.error));
  }

  return result.data;
};

// Async wrapper to handle exceptions in async routes
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

export const createAppointmentController = (appointmentService, config = scheduleConfig) => {
  return {
    getSchedule: (req, res) => {
      const now = nowInZone(config.timezone);

      res.json({
        data: {
          timezone: config.timezone,
          slotDurationMinutes: config.slotDurationMinutes,
          workingHours: config.workingHours,
          lunchBreak: config.lunchBreak,
          maxAdvanceBookingDays: config.maxAdvanceBookingDays,
          today: toDateString(now),
          serverTime: now.toISO()
        }
      });
    },

    getAvailability: asyncHandler((req, res) => {
      const { date } = parseWithSchema(availabilityQuerySchema, req.query, 'query');
      const availability = appointmentService.getDayAvailability(date);
      res.json({ data: availability });
    }),

    listBookings: asyncHandler((req, res) => {
      const { date } = parseWithSchema(bookingsQuerySchema, req.query, 'query');
      const bookings = appointmentService.listBookingsByDate(date);
      res.json({ data: bookings });
    }),

    createBooking: asyncHandler((req, res) => {
      const payload = parseWithSchema(createBookingSchema, req.body, 'body');
      const booking = appointmentService.createBooking(payload);
      res.status(201).json({ data: booking });
    }),

    cancelBooking: asyncHandler((req, res) => {
      const { id } = parseWithSchema(bookingIdParamSchema, req.params, 'params');
      appointmentService.cancelBooking(id);
      res.status(204).send();
    })
  };
};
