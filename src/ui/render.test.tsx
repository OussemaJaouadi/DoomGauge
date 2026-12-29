// Data-truth render tests: asserts computed numbers, hops, DSPS spillover, Quiet-mode column
// preservation, scoped Day Marker state, multi-day Behavioral BI charts, and zero-reelId briefs.

import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { DEEP_PULL_MS, DEFAULT_MIRROR_CONFIG } from '../shared/mirror';
import { buildRuns } from './analysis/runs';
import { burst, visit } from './analysis/testSupport';
import { buildDayWeight, buildWeekWeights, groupRunsByDate } from './analysis/weight';
import { SittingsPage } from './app/pages/Sittings';
import { TodayPage } from './app/pages/Today';
import { TrendsPage } from './app/pages/Trends';
import { buildPatternBrief } from './exportBrief';
import { DEFAULT_SETTINGS } from './settings';

const TODAY = '2026-10-18';

function fixtureData() {
  const visits = [
    // Morning break with a platform hop YT -> IG (2m total)
    visit({ date: TODAY, clock: '08:20', active: 60, video: 60, platform: 'youtube', reelId: 'SECRET_YT_ID' }),
    visit({ date: TODAY, clock: '08:22', active: 60, video: 60, platform: 'instagram', reelId: 'SECRET_IG_ID' }),
    // Deep pull crossing 23:00 (20 reels x 50s = 16m 40s)
    ...burst(TODAY, '22:45', 20, 50, { video: 45, platform: 'youtube' }),
    // Fast-skip rebound within 15m at 23:12 (2s)
    { ...visit({ date: TODAY, clock: '23:12', active: 2, video: 30, platform: 'youtube' }), endCause: 'closed' as const },
  ];
  const runs = buildRuns(visits, DEFAULT_SETTINGS.sessionGapMs);
  const runsByDate = groupRunsByDate(runs);
  return {
    visits,
    runs,
    runsByDate,
    day: buildDayWeight(runsByDate, TODAY, 23 * 60),
    week: buildWeekWeights(runsByDate, TODAY, 23 * 60),
  };
}

describe('Weight Canvas rendered data truth', () => {
  test('TodayPage renders exact duration, spillover past 23:00, scoped Day Marker state, and preserves columns in clock mode', () => {
    const { day, week } = fixtureData();
    const normal = renderToStaticMarkup(
      <TodayPage
        day={day}
        week={week}
        windDownMinutes={23 * 60}
        pullThresholdMs={DEEP_PULL_MS}
        ribbonMode="weight"
        markers={{ [TODAY]: 'headache' }}
        onSelectSitting={() => undefined}
        onRibbonMode={() => undefined}
        onToggleMarker={() => undefined}
        onSelectDate={() => undefined}
        onOpenSittings={() => undefined}
      />,
    );
    // Total active: 120s + 1000s + 2s = 1122s = 18m 42s
    expect(normal).toContain('18m 42s');
    expect(normal).toContain('of today’s reel time');
    expect(normal).toContain('+12m past 23:00');
    expect(normal).toMatch(/aria-pressed="true"[^>]*>headache<\/button>/);
    expect(normal).toContain('1 return');
    expect(normal).not.toContain('NaN');
    expect(normal).not.toContain('undefined');

    const clockView = renderToStaticMarkup(
      <TodayPage
        day={day}
        week={week}
        windDownMinutes={23 * 60}
        pullThresholdMs={DEEP_PULL_MS}
        ribbonMode="clock"
        markers={{}}
        onSelectSitting={() => undefined}
        onRibbonMode={() => undefined}
        onToggleMarker={() => undefined}
        onSelectDate={() => undefined}
        onOpenSittings={() => undefined}
      />,
    );
    expect(clockView).toContain('18m 42s');
    expect(clockView).toContain('24-hour attention tape');
    expect(clockView).toContain('Time split');
  });

  test('SittingsPage renders cross-platform hop label (YT -> IG) and exact sitting count', () => {
    const { runsByDate } = fixtureData();
    const html = renderToStaticMarkup(
      <SittingsPage
        runsByDate={runsByDate}
        anchorDate={TODAY}
        rangeKind="7d"
        windDownMinutes={23 * 60}
        pullThresholdMs={DEEP_PULL_MS}
        onRangeKind={() => undefined}
        onPlatform={() => undefined}
        onDeleteSitting={async () => undefined}
      />,
    );
    expect(html).toContain('title="YouTube → Instagram"');
    expect(html).toContain('<span class="sr-only">YT → IG</span>');
    expect(html).toContain('3 sittings');
    expect(html).not.toContain('NaN');
  });

  test('TrendsPage renders multi-day Behavioral BI charts with computed survival knee and next-day tax', () => {
    const multiDayVisits = [
      // 4 calm days + 3 late-night deep-pull days so both Survival knee and NextDayTax populate.
      ...burst('2026-10-12', '10:00', 4, 40, { video: 40, platform: 'youtube' }),
      ...burst('2026-10-13', '10:00', 4, 40, { video: 40, platform: 'youtube' }),
      ...burst('2026-10-14', '10:00', 4, 40, { video: 40, platform: 'instagram' }),
      ...burst('2026-10-15', '23:15', 20, 50, { video: 45, platform: 'instagram' }),
      ...burst('2026-10-16', '14:00', 6, 2, { video: 30, platform: 'youtube' }),
      ...burst('2026-10-16', '23:15', 20, 50, { video: 45, platform: 'instagram' }),
      ...burst('2026-10-17', '14:00', 6, 2, { video: 30, platform: 'youtube' }),
      ...burst('2026-10-18', '22:45', 20, 50, { video: 45, platform: 'youtube' }),
    ];
    const html = renderToStaticMarkup(
      <TrendsPage
        visits={multiDayVisits}
        uptime={[]}
        markers={{ [TODAY]: 'headache' }}
        anchorDate={TODAY}
        config={DEFAULT_MIRROR_CONFIG}
        pullThresholdMs={DEEP_PULL_MS}
      />,
    );
    expect(html).toContain('How long sittings last');
    expect(html).toContain('drop-off ~3m');
    expect(html).toContain('When sittings happen');
    expect(html).toContain('Where sittings start');
    expect(html).toContain('After calm night');
    expect(html).toContain('After late night');
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('undefined');
  });

  test('pattern-brief.md includes exact computed stats, daily marker row, and strips every raw reelId', () => {
    const { visits } = fixtureData();
    const md = buildPatternBrief(visits, [], { [TODAY]: 'headache' }, TODAY, DEFAULT_MIRROR_CONFIG, 7);
    expect(md).toContain('total_min: 19');
    expect(md).toContain('deep_pulls: 1');
    expect(md).toContain('rebounds_15m: 1');
    expect(md).toMatch(/\| 2026-10-18 \| 18m 42s \|.*\| headache \|/);
    expect(md).not.toContain('SECRET_YT_ID');
    expect(md).not.toContain('SECRET_IG_ID');
  });
});
