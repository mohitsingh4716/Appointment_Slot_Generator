import { useCallback } from 'react';
import { appointmentsApi } from '../../api/appointmentsApi';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import type { ScheduleInfo } from '../../types';

export const useScheduleInfo = () => {
  const loadSchedule = useCallback(
    (signal: AbortSignal): Promise<ScheduleInfo> => appointmentsApi.getSchedule(signal),
    []
  );

  return useAsyncResource(loadSchedule, { key: 'schedule' });
};
