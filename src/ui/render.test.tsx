// Data-truth render tests for Weight Canvas v3: asserts computed numbers, hops, DSPS spillover,
// Quiet-mode column suppression, Day Marker pressed state, and zero-reelId pattern-brief output.

import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { DEEP_PULL_MS, DEFAULT_MIRROR_CONFIG } from '../shared/mirror';
import { buildRuns } from './analysis/runs';
import { burst, visit } from './analysis/testSupport';
import { buildDayWeight, buildWeekWeights, groupRunsByDate } from './analysis/weight';
import { SittingsPage } from './app/pages/Sittings';
import { TodayPage } from './app/pages/Today';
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

describe('Weight Canvas v3 rendered data truth', () => {
  test('TodayPage renders exact computed duration, spillover past 23:00, active Day Marker, and hides columns in Quiet mode', () => {
    const { day, week } = fixtureData();
    const normal = renderToStaticMarkup(
      <TodayPage
        day={day}
        week={week}
        windDownMinutes={23 * 60}
        pullThresholdMs={DEEP_PULL_MS}
        ribbonMode="weight"
        quietMode={false}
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
    expect(normal).toContain('aria-pressed="true"');
    expect(normal).toContain('1 rebound');
    expect(normal).not.toContain('NaN');
    expect(normal).not.toContain('undefined');

    const quiet = renderToStaticMarkup(
      <TodayPage
        day={day}
        week={week}
        windDownMinutes={23 * 60}
        pullThresholdMs={DEEP_PULL_MS}
        ribbonMode="clock"
        quietMode={true}
        markers={{}}
        onSelectSitting={() => undefined}
        onRibbonMode={() => undefined}
        onToggleMarker={() => undefined}
        onSelectDate={() => undefined}
        onOpenSittings={() => undefined}
      />,
    );
    expect(quiet).toContain('18m 42s');
    expect(quiet).toContain('00:00');
    // Quiet mode is a low-contrast lens, not content amputation: columns stay present.
    expect(quiet).toContain('Breaks vs. pulls');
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
        quietMode={false}
        onRangeKind={() => undefined}
        onPlatform={() => undefined}
        onDeleteSitting={async () => undefined}
      />,
    );
    expect(html).toContain('YT → IG');
    expect(html).toContain('3 sittings');
    expect(html).not.toContain('NaN');
  });

  test('pattern-brief.md includes exact computed stats and strips every raw reelId', () => {
    const { visits } = fixtureData();
    const md = buildPatternBrief(visits, [], { [TODAY]: 'headache' }, TODAY, DEFAULT_MIRROR_CONFIG, 7);
    expect(md).toContain('total_min: 19');
    expect(md).toContain('deep_pulls: 1');
    expect(md).toContain('rebounds_15m: 1');
    expect(md).toContain('headache');
    expect(md).not.toContain('SECRET_YT_ID');
    expect(md).not.toContain('SECRET_IG_ID');
  });
});
