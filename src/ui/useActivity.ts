// One read per range, refreshed when the background reports a change inside it or the page
// becomes visible again. A failed refresh keeps the last data and reports it as stale.

import { useCallback, useEffect, useState } from 'react';

import { onActivityChanged, readActivity } from '#activity';
import type { ActivityData } from '../shared/visit';
import type { DateRange } from '../shared/time';
import { rangeOverlaps } from './summarize';

export type ActivityStatus = 'loading' | 'ready' | 'error' | 'stale';

export interface ActivityState {
  status: ActivityStatus;
  data?: ActivityData;
  error?: string;
  retry: () => void;
}

export function useActivity(range: DateRange): ActivityState {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Omit<ActivityState, 'retry'>>({ status: 'loading' });
  const { fromDate, toDate } = range;

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let again = false;

    const load = () => {
      if (inFlight) {
        again = true;
        return;
      }
      inFlight = true;
      readActivity({ fromDate, toDate }).then(
        (data) => {
          if (!cancelled) {
            setState({ status: 'ready', data });
          }
        },
        (cause: unknown) => {
          if (!cancelled) {
            const message = cause instanceof Error ? cause.message : String(cause);
            setState((previous) => (previous.data
              ? { status: 'stale', data: previous.data, error: message }
              : { status: 'error', error: message }));
          }
        },
      ).finally(() => {
        inFlight = false;
        if (again && !cancelled) {
          again = false;
          load();
        }
      });
    };

    load();
    const unsubscribe = onActivityChanged((dates) => {
      if (rangeOverlaps({ fromDate, toDate }, dates)) {
        load();
      }
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        load();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fromDate, toDate, attempt]);

  const retry = useCallback(() => {
    setState((previous) => (previous.data ? previous : { status: 'loading' }));
    setAttempt((value) => value + 1);
  }, []);

  return { ...state, retry };
}
