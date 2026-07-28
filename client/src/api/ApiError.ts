import type { ApiErrorDetail } from '../types';

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'SLOT_NOT_BOOKABLE'
  | 'BOOKING_CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNEXPECTED_RESPONSE';

export class ApiError extends Error {
  public readonly code: ApiErrorCode;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, code: ApiErrorCode, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }

  get fieldIssues(): ApiErrorDetail[] {
    if (!Array.isArray(this.details)) {
      return [];
    }

    return this.details.filter(
      (entry): entry is ApiErrorDetail =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as ApiErrorDetail).field === 'string' &&
        typeof (entry as ApiErrorDetail).message === 'string'
    );
  }

  get isRecoverable(): boolean {
    return this.code === 'BOOKING_CONFLICT' || this.code === 'SLOT_NOT_BOOKABLE';
  }
}

export const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) {
    return error;
  }

  if (error instanceof Error) {
    return new ApiError(error.message, 'NETWORK_ERROR', 0);
  }

  return new ApiError('An unexpected error occurred', 'INTERNAL_ERROR', 0);
};
