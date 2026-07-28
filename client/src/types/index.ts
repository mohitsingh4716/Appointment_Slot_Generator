export type SlotStatus = 'available' | 'booked' | 'lunch' | 'past';

export interface TimeInterval {
  start: string;
  end: string;
}

export interface Slot {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  startsAt: string;
  endsAt: string;
  label: string;
  status: SlotStatus;
  bookable: boolean;
  bookingId: string | null;
}

export interface DayAvailability {
  date: string;
  timezone: string;
  slotDurationMinutes: number;
  workingHours: TimeInterval;
  lunchBreak: TimeInterval;
  generatedAt: string;
  isToday: boolean;
  totals: Record<SlotStatus, number>;
  slots: Slot[];
}

export interface Booking {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  startsAt: string;
  endsAt: string;
  customerName: string;
  createdAt: string;
}

export interface ScheduleInfo {
  timezone: string;
  slotDurationMinutes: number;
  workingHours: TimeInterval;
  lunchBreak: TimeInterval;
  maxAdvanceBookingDays: number;
  today: string;
  serverTime: string;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}
