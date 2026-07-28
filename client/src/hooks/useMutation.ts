import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, toApiError } from '../api/ApiError';

export type MutationResult<TResult> =
  | { ok: true; data: TResult }
  | { ok: false; error: ApiError };

export interface Mutation<TInput, TResult> {
  mutate: (input: TInput) => Promise<MutationResult<TResult>>;
  isPending: boolean;
  error: ApiError | null;
  reset: () => void;
}

export const useMutation = <TInput, TResult>(
  mutationFn: (input: TInput) => Promise<TResult>
): Mutation<TInput, TResult> => {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const mountedRef = useRef(true);
  const mutationRef = useRef(mutationFn);
  mutationRef.current = mutationFn;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const mutate = useCallback(async (input: TInput): Promise<MutationResult<TResult>> => {
    setIsPending(true);
    setError(null);

    try {
      const data = await mutationRef.current(input);

      return { ok: true, data };
    } catch (caught) {
      const apiError = toApiError(caught);

      if (mountedRef.current) {
        setError(apiError);
      }

      return { ok: false, error: apiError };
    } finally {
      if (mountedRef.current) {
        setIsPending(false);
      }
    }
  }, []);

  const reset = useCallback(() => {
    setError(null);
  }, []);

  return { mutate, isPending, error, reset };
};
