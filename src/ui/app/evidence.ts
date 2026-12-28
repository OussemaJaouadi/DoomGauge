// The evidence behind a number (R23): resolve a drawer key against the model into rows.

import { localDateKey } from '../../shared/time';
import type { Visit } from '../../shared/visit';
import { BIN_MINUTES } from '../analysis/recurrence';
import type { OfflineWindow } from '../analysis/nights';
import type { Run } from '../analysis/runs';
import { COMPLETION_BOUNDS, DURATION_BOUNDS_MS } from '../analysis/viewing';
import { completion } from '../analysis/classify';
import { copy } from '../copy';
import { formatDuration, formatMinutes } from '../format';
import type { ReviewModel } from '../review/model';

export type Evidence =
  | { kind: 'runs'; title: string; rule: string; denominator: string; runs: Run[] }
  | { kind: 'pairs'; title: string; rule: string; denominator: string; pairs: { from: Run; to: Run; gapMs: number }[] }
  | { kind: 'visits'; title: string; rule: string; denominator: string; visits: Visit[] }
  | { kind: 'visit'; title: string; rule: string; denominator: string; visit: Visit; run?: Run; index?: number }
  | { kind: 'nights'; title: string; rule: string; denominator: string; nights: OfflineWindow[] };

function bucketIndex(value: number, bounds: number[], strict: boolean): number {
  const index = bounds.findIndex((bound) => (strict ? value < bound : value <= bound));
  return index === -1 ? bounds.length : index;
}

export function resolveEvidence(key: string, model: ReviewModel): Evidence | undefined {
  const [kind, ...rest] = key.split(':');
  const arg = rest.join(':');
  const r = copy.review;
  if (kind === 'runs') {
    return { kind: 'runs', title: copy.app.blocks.sessions, rule: r.footer.gap, denominator: `${model.runs.length}`, runs: model.runs };
  }
  if (kind === 'returns') {
    const minutes = Number(arg);
    const horizonMs = minutes * 60_000;
    const starts = model.runs.map((run) => run.start);
    const pairs = model.runs.flatMap((run, index) => {
      const next = model.runs[index + 1];
      if (!next) return [];
      const gapMs = next.start - run.end;
      return gapMs <= horizonMs && gapMs >= 0 ? [{ from: run, to: next, gapMs }] : [];
    });
    void starts;
    const count = model.returns.find((entry) => entry.horizonMs === horizonMs);
    return { kind: 'pairs', title: `${r.returns.title} ${r.returns.horizon(minutes)}`, rule: `A return is the next session starting within ${minutes} minutes of a session's end. Only sessions whose window the browser witnessed count.`, denominator: count ? `${r.returns.observed(count.returns, count.covered)} · ${count.origins} origins` : '', pairs };
  }
  if (kind === 'visit') {
    const visit = model.visits.find((candidate) => candidate.id === arg);
    if (!visit) return undefined;
    const run = model.runs.find((candidate) => candidate.visits.some((member) => member.id === visit.id));
    const index = run ? run.visits.findIndex((member) => member.id === visit.id) + 1 : undefined;
    const ev: Evidence = { kind: 'visit', title: `${copy.platforms[visit.platform]} · ${visit.reelId ?? copy.popup.tiles.dash}`, rule: 'One recorded visit. Every value is stored; nothing here is inferred.', denominator: localDateKey(visit.startedAt), visit };
    if (run) ev.run = run;
    if (index !== undefined) ev.index = index;
    return ev;
  }
  if (kind === 'bucket') {
    const [which, indexText] = arg.split(':');
    const index = Number(indexText);
    const visits = model.visits.filter((visit) => {
      if (which === 'dur') return bucketIndex(visit.activeMs, DURATION_BOUNDS_MS, true) === index;
      const ratio = completion(visit);
      return ratio !== undefined && bucketIndex(ratio, COMPLETION_BOUNDS, false) === index;
    });
    return { kind: 'visits', title: which === 'dur' ? r.viewing.durations : r.viewing.completions, rule: which === 'dur' ? 'Visits whose active time falls in this bucket.' : 'Visits whose active time over video length falls in this bucket.', denominator: `${visits.length} of ${model.visits.length}`, visits };
  }
  if (kind === 'slot') {
    const fromMin = Number(arg);
    const slot = model.recurrence?.slots.find((candidate) => candidate.fromMin === fromMin);
    const runs = model.runs.filter((run) => {
      const date = new Date(run.start);
      const minutes = date.getHours() * 60 + date.getMinutes();
      return slot ? minutes >= slot.fromMin && minutes < slot.toMin : Math.floor(minutes / BIN_MINUTES) * BIN_MINUTES === fromMin;
    });
    return { kind: 'runs', title: `${copy.app.blocks.slots} ${formatMinutes(fromMin)}–${formatMinutes(slot?.toMin ?? fromMin + BIN_MINUTES)}`, rule: 'Sessions that started inside this slot. A slot recurs on at least 3 days and 30% of recorded days.', denominator: slot && model.recurrence ? `${slot.days} of ${model.recurrence.recordedDays} recorded days` : '', runs };
  }
  if (kind === 'nights') {
    return { kind: 'nights', title: copy.app.blocks.sleep, rule: r.sleepHint, denominator: `${model.nights.filter((night) => night.ms !== undefined).length} of ${model.nights.length} nights known`, nights: model.nights };
  }
  if (kind === 'repeats') {
    const visits = model.visits.filter((visit) => model.repeats.ids.has(visit.id));
    return { kind: 'visits', title: r.records.repeat, rule: 'A visit whose platform and reel id already occurred earlier in the range.', denominator: r.repeats(model.repeats.count, model.repeats.reels), visits };
  }
  if (kind === 'gaps') {
    const pairs = model.runs.flatMap((run, index) => {
      const next = model.runs[index + 1];
      return run.gapToNextMs !== undefined && next ? [{ from: run, to: next, gapMs: run.gapToNextMs }] : [];
    });
    return { kind: 'pairs', title: copy.metrics.gap, rule: 'Gaps between consecutive sessions on the same day.', denominator: `${pairs.length} gaps · median ${model.gap.value === undefined ? copy.unknown : formatDuration(model.gap.value)}`, pairs };
  }
  if (kind === 'day') {
    const day = model.days.find((row) => row.date === arg);
    if (!day) return undefined;
    return { kind: 'runs', title: arg, rule: r.footer.gap, denominator: `${day.runs.length} sessions · ${day.visits} visits`, runs: day.runs };
  }
  return undefined;
}
