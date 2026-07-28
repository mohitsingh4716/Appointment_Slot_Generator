import { DateTime } from 'luxon';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { scheduleConfig } from '../utils/timeUtils.js';
import { createInMemoryBookingRepository } from '../data/bookings.js';

const TIMEZONE = scheduleConfig.timezone;
const NOW = DateTime.fromISO('2026-08-12T11:10:00', { zone: TIMEZONE });
const TODAY = '2026-08-12';
const TOMORROW = '2026-08-13';

let app;
let repository;

beforeEach(() => {
  repository = createInMemoryBookingRepository();
  app = createApp({ repository, clock: () => NOW });
});

const book = (payload) => request(app).post('/api/bookings').send(payload);

describe('GET /api/availability', () => {
  it('returns the full slot grid with schedule metadata', async () => {
    const response = await request(app).get('/api/availability').query({ date: TOMORROW });

    expect(response.status).toBe(200);
    expect(response.body.data.timezone).toBe(TIMEZONE);
    expect(response.body.data.slots).toHaveLength(18);
    expect(response.body.data.workingHours).toEqual({ start: '09:00', end: '18:00' });
    expect(response.body.data.lunchBreak).toEqual({ start: '13:00', end: '14:00' });
  });

  it('rejects a malformed date', async () => {
    const response = await request(app).get('/api/availability').query({ date: '12-08-2026' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a calendar date that does not exist', async () => {
    const response = await request(app).get('/api/availability').query({ date: '2026-02-30' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a date in the past', async () => {
    const response = await request(app).get('/api/availability').query({ date: '2026-08-11' });

    expect(response.status).toBe(400);
    expect(response.body.error.details.earliestAllowedDate).toBe(TODAY);
  });

  it('rejects a date beyond the booking horizon', async () => {
    const response = await request(app).get('/api/availability').query({ date: '2027-08-12' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires the date parameter', async () => {
    const response = await request(app).get('/api/availability');

    expect(response.status).toBe(400);
  });
});

describe('POST /api/bookings', () => {
  it('books an available slot', async () => {
    const response = await book({ date: TOMORROW, startTime: '10:00', customerName: 'Asha Menon' });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      date: TOMORROW,
      startTime: '10:00',
      endTime: '10:30',
      customerName: 'Asha Menon'
    });
  });

  it('removes the booked slot from availability', async () => {
    await book({ date: TOMORROW, startTime: '10:00', customerName: 'Asha Menon' });

    const response = await request(app).get('/api/availability').query({ date: TOMORROW });
    const slot = response.body.data.slots.find(
      (candidate) => candidate.startTime === '10:00'
    );

    expect(slot.status).toBe('booked');
    expect(slot.bookable).toBe(false);
  });

  it('rejects a duplicate booking with 409', async () => {
    await book({ date: TOMORROW, startTime: '10:00', customerName: 'Asha Menon' });
    const response = await book({
      date: TOMORROW,
      startTime: '10:00',
      customerName: 'Rohit Verma'
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('BOOKING_CONFLICT');
  });

  it('rejects a lunch break slot with 422', async () => {
    const response = await book({ date: TOMORROW, startTime: '13:30', customerName: 'Asha Menon' });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('SLOT_NOT_BOOKABLE');
  });

  it('rejects a past slot on today with 422', async () => {
    const response = await book({ date: TODAY, startTime: '09:30', customerName: 'Asha Menon' });

    expect(response.status).toBe(422);
    expect(response.body.error.details.status).toBe('past');
  });

  it('accepts a later slot on today', async () => {
    const response = await book({ date: TODAY, startTime: '11:30', customerName: 'Asha Menon' });

    expect(response.status).toBe(201);
  });

  it('rejects a time outside working hours', async () => {
    const response = await book({ date: TOMORROW, startTime: '18:30', customerName: 'Asha Menon' });

    expect(response.status).toBe(422);
  });

  it('rejects a time that is not aligned to the slot grid', async () => {
    const response = await book({ date: TOMORROW, startTime: '10:15', customerName: 'Asha Menon' });

    expect(response.status).toBe(422);
  });

  it('rejects an unparseable time', async () => {
    const response = await book({ date: TOMORROW, startTime: '25:00', customerName: 'Asha Menon' });

    expect(response.status).toBe(400);
  });

  it('rejects a missing customer name', async () => {
    const response = await book({ date: TOMORROW, startTime: '10:00' });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe('customerName');
  });

  it('rejects a customer name with script markup', async () => {
    const response = await book({
      date: TOMORROW,
      startTime: '10:00',
      customerName: '<script>alert(1)</script>'
    });

    expect(response.status).toBe(400);
  });

  it('trims surrounding whitespace from the customer name', async () => {
    const response = await book({
      date: TOMORROW,
      startTime: '10:00',
      customerName: '  Asha Menon  '
    });

    expect(response.body.data.customerName).toBe('Asha Menon');
  });
});

describe('GET and DELETE /api/bookings', () => {
  it('lists bookings for a date', async () => {
    await book({ date: TOMORROW, startTime: '10:00', customerName: 'Asha Menon' });
    await book({ date: TOMORROW, startTime: '09:30', customerName: 'Rohit Verma' });

    const response = await request(app).get('/api/bookings').query({ date: TOMORROW });

    expect(response.status).toBe(200);
    expect(response.body.data.map((entry) => entry.startTime)).toEqual([
      '09:30',
      '10:00'
    ]);
  });

  it('cancels a booking and frees the slot', async () => {
    const created = await book({
      date: TOMORROW,
      startTime: '10:00',
      customerName: 'Asha Menon'
    });

    const cancelled = await request(app).delete(`/api/bookings/${created.body.data.id}`);
    const availability = await request(app).get('/api/availability').query({ date: TOMORROW });

    expect(cancelled.status).toBe(204);
    expect(
      availability.body.data.slots.find(
        (slot) => slot.startTime === '10:00'
      ).status
    ).toBe('available');
  });

  it('returns 404 when cancelling an unknown booking', async () => {
    const response = await request(app).delete(
      '/api/bookings/2f1c3b7e-0e4a-4c0e-9a4e-8f0f6b6a1c2d'
    );

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for a malformed booking id', async () => {
    const response = await request(app).delete('/api/bookings/not-a-uuid');

    expect(response.status).toBe(400);
  });
});

describe('routing and metadata', () => {
  it('exposes schedule configuration', async () => {
    const response = await request(app).get('/api/schedule');

    expect(response.status).toBe(200);
    expect(response.body.data.slotDurationMinutes).toBe(30);
  });

  it('returns a structured 404 for unknown routes', async () => {
    const response = await request(app).get('/api/unknown');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
