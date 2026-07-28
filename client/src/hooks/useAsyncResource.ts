import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, toApiError } from '../api/ApiError';

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

export interface AsyncResource<TData> {
  data: TData | null;
  status: AsyncStatus;
  error: ApiError | null;
  isLoading: boolean;
  isRefreshing: boolean;
  reload: () => void;
}

interface UseAsyncResourceOptions {
  key: string;
  enabled?: boolean;
}

export const useAsyncResource = <TData>(
  loader: (signal: AbortSignal) => Promise<TData>,
  { key, enabled = true }: UseAsyncResourceOptions
): AsyncResource<TData> => {
  const [data, setData] = useState<TData | null>(null);
  const [status, setStatus] = useState<AsyncStatus>(enabled ? 'loading' : 'idle');
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const hasDataRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      setStatus('idle');
      return;
    }

    const controller = new AbortController();
    let active = true;

    setStatus('loading');
    setError(null);

    loaderRef
      .current(controller.signal)
      .then((result) => {
        if (!active) {
          return;
        }

        hasDataRef.current = true;
        setData(result);
        setStatus('success');
      })
      .catch((caught: unknown) => {
        if (!active || controller.signal.aborted) {
          return;
        }

        hasDataRef.current = false;
        setData(null);
        setError(toApiError(caught));
        setStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [key, enabled, reloadToken]);

  const reload = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  return {
    data,
    status,
    error,
    isLoading: status === 'loading' && !hasDataRef.current,
    isRefreshing: status === 'loading' && hasDataRef.current,
    reload
  };
};
