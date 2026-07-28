import { ApiError, type ApiErrorCode } from './ApiError';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';
const REQUEST_TIMEOUT_MS = 10_000;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  query?: Record<string, string>;
  signal?: AbortSignal;
}

interface ErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

const buildUrl = (path: string, query?: Record<string, string>): string => {
  const search = query ? new URLSearchParams(query).toString() : '';

  return `${BASE_URL}${path}${search ? `?${search}` : ''}`;
};

const readErrorPayload = async (response: Response): Promise<ErrorPayload> => {
  try {
    return (await response.json()) as ErrorPayload;
  } catch {
    return {};
  }
};

const statusFallbackMessage = (status: number): string => {
  if (status >= 500) {
    return 'The server could not complete the request. Please try again.';
  }

  if (status === 429) {
    return 'Too many requests. Please wait a moment and try again.';
  }

  return 'The request could not be completed.';
};

export const request = async <TData>(path: string, options: RequestOptions = {}): Promise<TData> => {
  const { method = 'GET', body, query, signal } = options;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const abortListener = () => controller.abort();
  signal?.addEventListener('abort', abortListener);

  try {
    const response = await fetch(buildUrl(path, query), {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });

    if (!response.ok) {
      const payload = await readErrorPayload(response);

      throw new ApiError(
        payload.error?.message ?? statusFallbackMessage(response.status),
        (payload.error?.code as ApiErrorCode) ?? 'UNEXPECTED_RESPONSE',
        response.status,
        payload.error?.details
      );
    }

    if (response.status === 204) {
      return undefined as TData;
    }

    const payload = (await response.json()) as { data?: TData };

    if (payload.data === undefined) {
      throw new ApiError('The server returned an unexpected response', 'UNEXPECTED_RESPONSE', 200);
    }

    return payload.data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (signal?.aborted) {
      throw new ApiError('Request cancelled', 'TIMEOUT', 0);
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('The request timed out. Check that the API server is running.', 'TIMEOUT', 0);
    }

    throw new ApiError(
      'Unable to reach the server. Check that the API is running on port 4000.',
      'NETWORK_ERROR',
      0
    );
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', abortListener);
  }
};
