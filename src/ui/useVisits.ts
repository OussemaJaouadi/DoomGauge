// Reads raw visits for a date range. The review page reads once; the popup also refreshes when
// the background reports a change inside the range or the page becomes visible again.

import { useCallback, useEffect, useState } from 'react';

import { onActivityChanged, readUptime, readVisits } from '#activity';
import type { UptimeWindow } from '../shared/messages';
import type { Visit } from '../shared/visit';
import type { DateRange } from '../shared/time';
import { rangeOverlaps } from './summarize';

export type VisitsStatus = 'loading' | 'ready' | 'error' | 'stale';

export interface VisitsState {
  status: VisitsStatus;
  visits?: Visit[];
  uptime?: UptimeWindow[];
  readAt?: number;
  error?: string;
  retry: () => void;
}

export function useVisits(range: DateRange, live: boolean): VisitsState {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Omit<VisitsState, 'retry'>>({ status: 'loading' });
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
      Promise.all([readVisits({ fromDate, toDate }), readUptime({ fromDate, toDate }).catch(() => [] as UptimeWindow[])]).then(
        ([visits, uptime]) => {
          if (!cancelled) {
            setState({ status: 'ready', visits, uptime, readAt: Date.now() });
          }
        },
        (cause: unknown) => {
          if (!cancelled) {
            const message = cause instanceof Error ? cause.message : String(cause);
            setState((previous) => (previous.visits
              ? { status: 'stale', visits: previous.visits, uptime: previous.uptime, readAt: previous.readAt, error: message }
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
    if (!live) {
      return () => {
        cancelled = true;
      };
    }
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
  }, [fromDate, toDate, live, attempt]);

  const retry = useCallback(() => {
    setState((previous) => (previous.visits ? previous : { status: 'loading' }));
    setAttempt((value) => value + 1);
  }, []);

  return { ...state, retry };
}
