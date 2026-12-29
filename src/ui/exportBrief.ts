// One-click local `pattern-brief.md` generator for Obsidian or an offline/local LLM.
// Contains zero reelIds, zero URLs, zero network calls — pure factual aggregates + neutral guardrails.

import type { UptimeWindow } from '../shared/messages';
import { formatWindDownLabel, type DayMarkers, type MirrorConfig } from '../shared/mirror';
import { addDays, localDateKey } from '../shared/time';
import type { Visit } from '../shared/visit';
import { personalCircadianAnchor, personalSittingThreshold, witnessedQuietCoverage } from './analysis/baselines';
import { buildRuns } from './analysis/runs';
import { buildDayWeight, groupRunsByDate, type DayWeight } from './analysis/weight';
import { formatClock, formatDuration, formatPercent } from './format';

function formatUnwrapped(mins: number): string {
  const wrapped = ((Math.round(mins) % (24 * 60)) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
}

export function buildPatternBrief(
  visits: Visit[],
  uptime: UptimeWindow[],
  markers: DayMarkers,
  anchorDate: string,
  config: MirrorConfig,
  windowDays = 14,
): string {
  const fromDate = addDays(anchorDate, -(windowDays - 1));
  const inWindow = visits.filter((v) => {
    const d = localDateKey(v.startedAt);
    return d >= fromDate && d <= anchorDate;
  });
  const runs = buildRuns(inWindow, config.sessionGapMs);
  const byDate = groupRunsByDate(runs);

  const days: DayWeight[] = [];
  for (let i = 0; i < windowDays; i++) {
    days.push(buildDayWeight(byDate, addDays(fromDate, i), config.windDownMinutes));
  }
  const activeDays = days.filter((d) => d.totalMs > 0);
  const totalMs = activeDays.reduce((s, d) => s + d.totalMs, 0);
  const pullsMs = activeDays.reduce((s, d) => s + d.pullsMs, 0);
  const pullsCount = activeDays.reduce((s, d) => s + d.pullsCount, 0);
  const breaksCount = activeDays.reduce((s, d) => s + d.breaksCount, 0);
  const fastSkips = activeDays.reduce((s, d) => s + d.fastSkips, 0);
  const watched = activeDays.reduce((s, d) => s + d.watchedCount, 0);
  const loops = activeDays.reduce((s, d) => s + d.loopCount, 0);
  const returns5 = activeDays.reduce((s, d) => s + d.returns5, 0);
  const returns15 = activeDays.reduce((s, d) => s + d.returns15, 0);
  const closedRebounds = activeDays.reduce((s, d) => s + d.closedRebounds, 0);
  const hopsTotal = activeDays.reduce((s, d) => s + d.hopsTotal, 0);
  const passesTotal = activeDays.reduce((s, d) => s + d.passesTotal, 0);
  const mutedMs = activeDays.reduce((s, d) => s + d.mutedShare * d.totalMs, 0);
  const avgActiveMs = activeDays.length > 0 ? Math.round(totalMs / activeDays.length) : 0;

  const circadian = personalCircadianAnchor(runs, anchorDate);
  const p75 = personalSittingThreshold(runs);
  const coverage = witnessedQuietCoverage(runs, uptime);

  const lines: string[] = [
    '---',
    `generated: ${anchorDate}`,
    `window: ${fromDate}..${anchorDate}`,
    `active_days: ${activeDays.length}`,
    `total_min: ${Math.round(totalMs / 60_000)}`,
    `avg_active_day_min: ${Math.round(avgActiveMs / 60_000)}`,
    `deep_pulls: ${pullsCount}`,
    `short_breaks: ${breaksCount}`,
    `pull_share: ${Math.round((totalMs > 0 ? pullsMs / totalMs : 0) * 100)}%`,
    `fast_skip_share_under_3s: ${Math.round((watched + fastSkips > 0 ? fastSkips / (watched + fastSkips) : 0) * 100)}%`,
    `rebounds_5m: ${returns5}`,
    `rebounds_15m: ${returns15}`,
    `muted_share: ${Math.round((totalMs > 0 ? mutedMs / totalMs : 0) * 100)}%`,
    `wind_down_cutoff: "${formatWindDownLabel(config.windDownMinutes)}"`,
    '---',
    '',
    `# DoomGauge Pattern Brief (${fromDate} to ${anchorDate})`,
    '',
    '> Guardrails if pasting into a local LLM: describe factual patterns vs. baseline only. Do not score, diagnose, praise, or moralize. Note that missing hours may mean the browser was closed or another device was used.',
    '',
    '## Summary',
    `- Active days: ${activeDays.length}/${windowDays} · Total: ${formatDuration(totalMs)} (avg ${formatDuration(avgActiveMs)}/active day)`,
    `- Sitting shape: ${breaksCount} breaks (<15m) · ${pullsCount} deep pulls (${formatPercent(totalMs > 0 ? pullsMs / totalMs : 0)} of time)${p75 ? ` · personal p75 sitting: ${formatDuration(p75)}` : ''}`,
    `- Reel texture: ${watched} settled (${loops} looped) · ${fastSkips} fast skips (<3s) · ${passesTotal} passed without playing · ${hopsTotal} mid-sitting app hops`,
    `- Stutters & focus: ${returns15} rebounds ≤15m (${returns5} ≤5m, ${closedRebounds} after closing tab) · Muted share: ${formatPercent(totalMs > 0 ? mutedMs / totalMs : 0)}`,
  ];
  if (circadian) {
    lines.push(`- Personal sleep edge (14d median): ${formatUnwrapped(circadian.medianLastMin)} (${circadian.sampleDays} days)`);
  }
  if (coverage) {
    lines.push(`- Witnessed quiet gaps: browser open during ${formatPercent(coverage.meanWitnessed)} of ${coverage.gaps} quiet stretches`);
  }

  lines.push('', '## Daily Log', '| Date | Active | Breaks / Pulls | Fast skips | Rebounds ≤15m | Muted | Last reel | Marker |', '| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const d of days) {
    const marker = markers[d.date] ?? '—';
    const last = d.lastReelEnd !== undefined ? formatClock(d.lastReelEnd) : '—';
    lines.push(
      `| ${d.date} | ${formatDuration(d.totalMs)} | ${d.breaksCount}b / ${d.pullsCount}p | ${d.fastSkips} | ${d.returns15} | ${formatPercent(d.mutedShare)} | ${last} | ${marker} |`,
    );
  }
  lines.push('');
  return lines.join('\n');
}

export function downloadMarkdown(markdown: string, filename: string, doc: Document = document): void {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = doc.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  doc.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
