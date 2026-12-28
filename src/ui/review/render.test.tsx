// Every analysis view rendered against generated visits: no NaN, no undefined, the right labels.

import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';

import { TooltipProvider } from '../components/tooltip';

import { burst, visit } from '../analysis/testSupport';
import { copy } from '../copy';
import { ActiveDialog, GapsDialog, OfflineDialog, RunsDialog } from '../popup/logDialogs';
import { buildPopupModel } from '../popup/model';
import { EndingsDialog, InsideDialog, NightDialog } from '../popup/runDialogs';
import { MAX_QUERY_DAYS } from '../../shared/messages';
import { addDays, dayCount } from '../../shared/time';
import type { Visit } from '../../shared/visit';
import { Calendar } from '../app/Calendar';
import { FilterBar } from '../app/FilterBar';
import { Bars, Lines, Scatter, Shares } from '../app/charts';
import { DayView } from './DayView';
import { Density } from './Density';
import { Endings } from './Endings';
import { Records } from './Records';
import { Viewing } from './Viewing';
import { InsideRuns } from './InsideRuns';
import { buildReviewModel, extendedRange } from './model';
import { RunsTimeline } from './RunsTimeline';
import { SleepEdge } from './SleepEdge';

const TODAY = '2026-10-18';

function sample(): Visit[] {
  const visits: Visit[] = [];
  for (let back = 0; back < 40; back++) {
    const date = addDays(TODAY, -back);
    visits.push(...burst(date, '08:20', 6, 40, { video: 45, platform: 'youtube' }));
    visits.push(...burst(date, '13:00', 20, 50, { video: 40, platform: 'instagram', gapSeconds: 3 }));
    visits.push(visit({ date, clock: '13:19', active: 2, video: 30, platform: 'youtube' }));
    visits.push(...burst(date, '22:10', 12, 45, { video: 45, platform: 'instagram' }));
    if (back % 3 === 0) {
      visits.push(visit({ date, clock: '22:27', active: 90, video: 30, platform: 'youtube' }));
    }
  }
  visits.push(visit({ date: TODAY, clock: '14:12', active: 15, status: 'open', platform: 'facebook' }));
  return visits;
}

const render = (element: ReactElement) => renderToStaticMarkup(<TooltipProvider>{element}</TooltipProvider>);

const clean = (html: string) => {
  expect(html).not.toContain('NaN');
  expect(html).not.toContain('undefined');
  expect(html).not.toContain('Infinity');
};

describe('review sections', () => {
  const visits = sample();
  const model = buildReviewModel(visits, { fromDate: addDays(TODAY, -6), toDate: TODAY });

  test('model has baselines and runs', () => {
    expect(model.runs.length).toBeGreaterThan(14);
    expect(model.returns).toHaveLength(3);
    expect(model.recurrence?.slots.length).toBeGreaterThan(0);
    expect(model.viewing.completed).toBeGreaterThan(0);
    expect(model.active.baseline).toBeDefined();
    expect(model.gap.value).toBeDefined();
    expect(model.anatomy).toBeDefined();
    expect(model.nights).toHaveLength(7);
    // First night of the range uses the day before the range, and empty uptime leaves witnessed undefined.
    expect(model.nights[0]!.ms).toBeDefined();
    expect(model.nights[0]!.witnessed).toBeUndefined();
    expect(model.weeks.enough).toBe(true);
  });

  test('extendedRange stays within MAX_QUERY_DAYS for 90d and wide custom ranges', () => {
    const r90 = extendedRange({ fromDate: addDays(TODAY, -89), toDate: TODAY }, TODAY);
    expect(dayCount(r90.fromDate, r90.toDate)).toBeLessThanOrEqual(MAX_QUERY_DAYS);
    const custom = extendedRange({ fromDate: addDays(TODAY, -199), toDate: TODAY }, TODAY);
    expect(dayCount(custom.fromDate, custom.toDate)).toBeLessThanOrEqual(MAX_QUERY_DAYS);
    const dayModel = buildReviewModel(visits, { fromDate: TODAY, toDate: TODAY });
    expect(dayModel.nights).toHaveLength(1);
    expect(dayModel.nights[0]!.ms).toBeDefined();
  });

  test('every section renders clean', () => {
    clean(render(<RunsTimeline days={model.days} today={TODAY} onOpenDay={() => undefined} />));
    clean(render(<InsideRuns anatomy={model.anatomy} hops={model.hops} />));
    clean(render(<Endings endings={model.endings} rebounds={model.rebounds} total={model.runs.length} starts={model.starts} />));
    clean(render(<SleepEdge nights={model.nights} median={model.offlineMedian} />));
    clean(render(<Density hours={model.hours} concentration={model.concentration} recurrence={model.recurrence} />));
    clean(render(<Viewing model={model.viewing} />));
    const records = render(<Records visits={model.visits} repeatIds={model.repeats.ids} />);
    clean(records);
    expect(records).toContain(copy.review.records.pageOf(1, Math.ceil(model.visits.length / 10), model.visits.length));
    const bar = render(<FilterBar rules={[{ field: 'platform', operator: 'in', values: ['youtube'] }, { field: 'active', operator: 'gte', values: [] }]} onChange={() => undefined} />);
    clean(bar);
    expect(bar).toContain(copy.review.filterUi.add);
    expect(bar).toContain('border-dashed');
    const calendar = render(<Calendar days={model.days} today={TODAY} onOpenDay={() => undefined} />);
    clean(calendar);
    expect(calendar).toContain('October');
    const endings = render(<Endings endings={model.endings} rebounds={model.rebounds} total={model.runs.length} starts={model.starts} returns={model.returns} repeats={model.repeats} />);
    expect(endings).toContain(copy.review.returns.title);
    clean(render(<Bars values={model.weeks.profile} labels={['M', 'T', 'W', 'T', 'F', 'S', 'S']} format={String} />));
    clean(render(<Lines series={[{ name: 'first', color: 'red', values: model.weeks.drift.map((point) => point.firstMin) }]} labels={model.weeks.drift.map((point) => point.date)} format={String} min={0} max={1560} />));
    clean(render(<Shares weeks={model.weeks.shares.map((week) => ({ label: week.fromDate, shares: week.shares }))} />));
    clean(render(<Scatter points={model.weeks.dose.map((point) => ({ x: point.totalMs, y: point.nextFirstMin, label: point.date }))} xFormat={String} yFormat={String} xTicks={[0, 600000]} yTicks={[0, 720, 1440]} yMin={0} yMax={1440} xName="x" yName="y" />));
    const day = render(<DayView day={model.days[6]!} repeatIds={model.repeats.ids} onBack={() => undefined} />);
    clean(day);
    expect(day).toContain(copy.review.day.runTitle(1));
    expect(day).toContain(copy.classes.open);
  });

  test('an empty range renders placeholders, not errors', () => {
    const empty = buildReviewModel([], { fromDate: addDays(TODAY, -6), toDate: TODAY });
    clean(render(<InsideRuns anatomy={empty.anatomy} hops={empty.hops} />));
    clean(render(<SleepEdge nights={empty.nights} median={empty.offlineMedian} />));
    clean(render(<Bars values={empty.weeks.profile} labels={['M', 'T', 'W', 'T', 'F', 'S', 'S']} format={String} />));
  });
});

describe('popup dialogs', () => {
  const visits = sample();
  const now = new Date(2026, 9, 18, 14, 32).getTime();
  const model = buildPopupModel(visits, TODAY, now);

  test('model carries today and baselines cut at this hour', () => {
    expect(model.runs.length).toBeGreaterThanOrEqual(2);
    expect(model.active.baseline).toBeDefined();
    expect(model.active.baseline!.max).toBeLessThan(model.active.value! + 1);
    expect(model.offline.window?.ms).toBeDefined();
    expect(model.offline.nights).toHaveLength(7);
  });

  test('every dialog renders clean', () => {
    clean(render(<ActiveDialog model={model} currentHour={14} />));
    clean(render(<RunsDialog model={model} currentHour={14} />));
    clean(render(<GapsDialog model={model} />));
    clean(render(<InsideDialog model={model} />));
    clean(render(<NightDialog model={model} />));
    clean(render(<EndingsDialog model={model} />));
    clean(render(<OfflineDialog model={model} />));
  });

  test('an empty day renders the no-run notices', () => {
    const empty = buildPopupModel([], TODAY, now);
    expect(render(<RunsDialog model={empty} currentHour={14} />)).toContain(copy.popup.dialogs.noRuns);
    expect(render(<GapsDialog model={empty} />)).toContain(copy.popup.dialogs.noGaps);
    clean(render(<ActiveDialog model={empty} currentHour={14} />));
  });
});
