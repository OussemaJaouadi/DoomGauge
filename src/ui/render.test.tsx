// Smoke and render tests for the Weight Canvas App, 4 views, and Popup.

import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { DEFAULT_MIRROR_CONFIG } from '../shared/mirror';
import { addDays } from '../shared/time';
import { buildRuns } from './analysis/runs';
import { burst, visit } from './analysis/testSupport';
import { buildDayWeight, buildWeekWeights } from './analysis/weight';
import { App } from './App';
import { SettingsPage } from './app/pages/Settings';
import { SittingsPage } from './app/pages/Sittings';
import { TodayPage } from './app/pages/Today';
import { TrendsPage } from './app/pages/Trends';
import { copy } from './copy';
import { PopupApp } from './PopupApp';
import { DEFAULT_SETTINGS } from './settings';

const TODAY = '2026-10-18';

function sampleVisits() {
  const visits = [];
  for (let back = 0; back < 14; back++) {
    const date = addDays(TODAY, -back);
    visits.push(...burst(date, '08:20', 4, 30, { video: 30, platform: 'instagram' }));
    visits.push(...burst(date, '22:45', 22, 50, { video: 45, platform: 'youtube' }));
    visits.push(visit({ date, clock: '23:12', active: 4, video: 30, platform: 'youtube' }));
  }
  return visits;
}

function assertClean(html: string): void {
  expect(html).not.toContain('NaN');
  expect(html).not.toContain('undefined');
  expect(html).not.toContain('Infinity');
}

describe('Weight Canvas surfaces', () => {
  test('popup renders the header, loading notice and app link', () => {
    const html = renderToStaticMarkup(<PopupApp />);
    expect(html).toContain(copy.today);
    expect(html).toContain(copy.loading);
    expect(html).toContain(copy.openApp);
    assertClean(html);
  });

  test('app renders the 4 calm views and loading state without sidebar bloat', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('DoomGauge');
    expect(html).toContain('Today');
    expect(html).toContain('Sittings');
    expect(html).toContain('Trends');
    expect(html).toContain('Settings');
    expect(html).toContain(copy.loading);
    assertClean(html);
  });

  test('all 4 Weight Canvas pages render cleanly against real visits', () => {
    const visits = sampleVisits();
    const runs = buildRuns(visits, DEFAULT_SETTINGS.sessionGapMs);
    const day = buildDayWeight(runs, TODAY, DEFAULT_SETTINGS.windDownMinutes);
    const week = buildWeekWeights(runs, TODAY, DEFAULT_SETTINGS.windDownMinutes);

    const todayHtml = renderToStaticMarkup(
      <TodayPage day={day} week={week} windDownMinutes={DEFAULT_SETTINGS.windDownMinutes} onSelectDate={() => undefined} onOpenSittings={() => undefined} />,
    );
    expect(todayHtml).toContain('Breaks vs. pulls');
    expect(todayHtml).toContain('Bounce-backs');
    assertClean(todayHtml);

    const sittingsHtml = renderToStaticMarkup(
      <SittingsPage allRuns={runs} anchorDate={TODAY} rangeKind="7d" windDownMinutes={DEFAULT_SETTINGS.windDownMinutes} onRangeKind={() => undefined} onPlatform={() => undefined} />,
    );
    expect(sittingsHtml).toContain('Watched vs. skipped');
    assertClean(sittingsHtml);

    const trendsHtml = renderToStaticMarkup(
      <TrendsPage visits={visits} anchorDate={TODAY} sessionGapMs={DEFAULT_SETTINGS.sessionGapMs} windDownMinutes={DEFAULT_SETTINGS.windDownMinutes} />,
    );
    expect(trendsHtml).toContain('Weekday rhythm');
    assertClean(trendsHtml);

    const settingsHtml = renderToStaticMarkup(
      <SettingsPage settings={DEFAULT_SETTINGS} mirror={DEFAULT_MIRROR_CONFIG} visitCount={visits.length} recordedDays={14} today={TODAY} onSettings={() => undefined} onMirror={() => undefined} />,
    );
    expect(settingsHtml).toContain('Wind-down cutoff');
    expect(settingsHtml).toContain('Reel corner counter');
    expect(settingsHtml).toContain('Gentle 3s airlock');
    assertClean(settingsHtml);
  });
});
