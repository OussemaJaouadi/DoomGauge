// Reads raw visits for a date range, delta-patching only changed dates on live updates
// so reel checkpoints never re-fetch 90 days of visits or uptime over IPC.

import { useCallback, useEffect, useState } from 'react';

import { onActivityChanged, readActivity, readUptime, readVisits } from '#activity';
import type { UptimeWindow } from '../shared/messages';
import { localDateKey, type DateRange } from '../shared/time';
import type { Visit } from '../shared/visit';

export type VisitsStatus = 'loading' | 'ready' | 'error' | 'stale';

export interface VisitsState {
  status: VisitsStatus;
  visits?: Visit[];
  uptime?: UptimeWindow[];
  savingIssues: number;
  readAt?: number;
  error?: string;
  retry: () => void;
}

function mergeDeltaVisits(existing: Visit[], minDate: string, maxDate: string, fresh: Visit[]): Visit[] {
  const kept = existing.filter((v) => {
    const d = localDateKey(v.startedAt);
    return d < minDate || d > maxDate;
  });
  const byId = new Map<string, Visit>();
  for (const v of kept) byId.set(v.id, v);
  for (const v of fresh) byId.set(v.id, v);
  return [...byId.values()].sort((a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : 1));
}

export function useVisits(range: DateRange, live: boolean): VisitsState {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Omit<VisitsState, 'retry'>>({ status: 'loading', savingIssues: 0 });
  const { fromDate, toDate } = range;

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let pendingFull = false;
    const pendingDates = new Set<string>();

    const finish = () => {
      inFlight = false;
      if (cancelled) return;
      if (pendingFull) {
        pendingFull = false;
        pendingDates.clear();
        loadFull();
      } else if (pendingDates.size > 0) {
        const next = [...pendingDates];
        pendingDates.clear();
        loadDelta(next);
      }
    };

    const loadFull = () => {
      if (inFlight) { pendingFull = true; return; }
      inFlight = true;
      Promise.all([
        readVisits({ fromDate, toDate }),
        readUptime({ fromDate, toDate }).catch(() => [] as UptimeWindow[]),
        readActivity({ fromDate: toDate, toDate }).then((a) => a.savingIssues, () => 0),
      ]).then(
        ([visits, uptime, savingIssues]) => {
          if (!cancelled) setState({ status: 'ready', visits, uptime, savingIssues, readAt: Date.now() });
        },
        (cause: unknown) => {
          if (cancelled) return;
          const message = cause instanceof Error ? cause.message : String(cause);
          setState((prev) => (prev.visits
            ? { ...prev, status: 'stale', error: message }
            : { status: 'error', savingIssues: 0, error: message }));
        },
      ).finally(finish);
    };

    const loadDelta = (dates: string[]) => {
      const relevant = dates.filter((d) => d >= fromDate && d <= toDate).sort();
      if (relevant.length === 0) return;
      if (inFlight) { for (const d of relevant) pendingDates.add(d); return; }
      inFlight = true;
      const minDate = relevant[0]!;
      const maxDate = relevant[relevant.length - 1]!;
      readVisits({ fromDate: minDate, toDate: maxDate }).then(
        (fresh) => {
          if (cancelled) return;
          setState((prev) => {
            if (!prev.visits) return prev;
            return { ...prev, status: 'ready', visits: mergeDeltaVisits(prev.visits, minDate, maxDate, fresh), readAt: Date.now() };
          });
        },
        () => undefined,
      ).finally(finish);
    };

    loadFull();
    if (!live) return () => { cancelled = true; };

    const unsubscribe = onActivityChanged((dates) => loadDelta(dates));
    const onVisible = () => { if (document.visibilityState === 'visible') loadFull(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fromDate, toDate, live, attempt]);

  const retry = useCallback(() => {
    setState((prev) => (prev.visits ? prev : { status: 'loading', savingIssues: 0 }));
    setAttempt((value) => value + 1);
  }, []);

  return { ...state, retry };
}
