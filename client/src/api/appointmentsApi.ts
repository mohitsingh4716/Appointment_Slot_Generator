import type { Booking, DayAvailability, ScheduleInfo } from '../types';
import { request } from './httpClient';

export interface CreateBookingInput {
  date: string;
  startTime: string;
  customerName: string;
}

export const appointmentsApi = {
  getSchedule: (signal?: AbortSignal) => request<ScheduleInfo>('/schedule', { signal }),

  getAvailability: (date: string, signal?: AbortSignal) =>
    request<DayAvailability>('/availability', { query: { date }, signal }),

  getBookings: (date: string, signal?: AbortSignal) =>
    request<Booking[]>('/bookings', { query: { date }, signal }),

  createBooking: (input: CreateBookingInput) =>
    request<Booking>('/bookings', { method: 'POST', body: input }),

  cancelBooking: (id: string) => request<void>(`/bookings/${id}`, { method: 'DELETE' })
};
