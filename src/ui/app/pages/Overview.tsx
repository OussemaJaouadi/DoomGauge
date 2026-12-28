// Overview and the platform pages: five instruments, platforms, sessions, slots, sleep.

import { PLATFORMS } from '../../../shared/visit';
import { copy } from '../../copy';
import { formatDuration, formatPercent, formatRate } from '../../format';
import { DotLine, Donut, MiniBars, Ring, Swatch } from '../../glyphs';
import { Density } from '../../review/Density';
import { RunsTimeline } from '../../review/RunsTimeline';
import { SleepEdge } from '../../review/SleepEdge';
import { Block, Instrument } from '../Instrument';
import { buildHash } from '../router';
import type { PageProps } from '../router';

export function OverviewPage({ model, route, today, openDrawer, openDay }: PageProps) {
  const runCount = model.runCount.value ?? 0;
  const perDay = model.lengthDays > 0 ? runCount / model.lengthDays : 0;
  const fifteen = model.returns[1];
  const allActive = PLATFORMS.reduce((sum, platform) => sum + model.platformTotals[platform], 0);
  return (
    <div className="flex flex-col gap-7">
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 border-b pb-4 md:grid-cols-3 xl:grid-cols-5">
        <Instrument glyph={<Donut values={model.platformTotals} label="" stroke={16} />} value={model.active.value ?? 0} format={formatDuration} label={`${copy.metrics.active.toLowerCase()} · ${copy.reels(model.visits.length)}`} baseline={model.active.baseline} onOpen={() => openDrawer('runs')} />
        <Instrument glyph={<MiniBars values={model.days.map((day) => day.runs.length)} height={36} label="" className="w-12" />} value={runCount} format={(count) => String(Math.round(count))} label={`${copy.app.blocks.sessions.toLowerCase()} · ${copy.app.perDay(formatRate(perDay))}`} baseline={model.runCount.baseline} baselineFormat={String} onOpen={() => openDrawer('runs')} />
        <Instrument glyph={<DotLine values={model.gaps} max={Math.max(10 * 3_600_000, ...model.gaps)} marker={model.gap.value} height={30} label="" className="w-14" />} value={model.gap.value} format={formatDuration} label={copy.metrics.gap.toLowerCase()} baseline={model.gap.baseline} onOpen={() => openDrawer('gaps')} />
        <Instrument glyph={<Ring fraction={fifteen && fifteen.covered > 0 ? fifteen.returns / fifteen.covered : 0} label="" stroke={16} className="[&_circle:nth-child(2)]:stroke-run" />} value={fifteen?.returns} format={(count) => `${Math.round(count)} of ${fifteen?.covered ?? 0}`} label={`${copy.review.returns.title.toLowerCase()} 15 min${fifteen && fifteen.covered < fifteen.origins ? ` · ${fifteen.covered} of ${fifteen.origins} covered` : ''}`} onOpen={() => openDrawer('returns:15')} />
        <Instrument glyph={<Ring fraction={model.night.value ?? 0} label="" stroke={16} />} value={model.night.value} format={formatPercent} label={copy.metrics.night.toLowerCase()} baseline={model.night.baseline} onOpen={() => openDrawer('nights')} />
      </div>
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:gap-x-10">
        <Block title={copy.app.blocks.sessions} hint={copy.review.footer.gap} aside={copy.review.runsHint(model.runs.length)}>
          <RunsTimeline days={model.days} today={today} onOpenDay={openDay} />
        </Block>
        <div className="flex flex-col gap-7">
          {route.platformPage ? null : (
            <Block title={copy.app.blocks.platforms} hint={copy.app.blocks.share.toLowerCase()}>
              <div className="flex items-center gap-4">
                <Donut values={model.platformTotals} label={copy.app.blocks.share} center={formatDuration(allActive)} className="w-[84px]" />
                <div className="flex min-w-0 flex-1 flex-col text-xs">
                  <div className="grid grid-cols-[10px_1fr_64px_48px_44px] gap-x-3 pb-1 text-xs text-muted-foreground"><span /><span /><span className="text-right">active</span><span className="text-right">reels</span><span className="text-right">share</span></div>
                  {PLATFORMS.map((platform) => {
                    const active = model.platformTotals[platform];
                    const reels = model.visits.filter((visit) => visit.platform === platform).length;
                    return (
                      <a key={platform} href={buildHash({ ...route, page: 'overview', platformPage: platform, day: undefined, drawer: undefined })} className="grid grid-cols-[10px_1fr_64px_48px_44px] items-center gap-x-3 border-t py-1.5 text-foreground no-underline transition-colors hover:bg-accent/40 motion-reduce:transition-none">
                        <Swatch kind={platform} /><span>{copy.platforms[platform]}</span>
                        <span className="text-right font-mono">{formatDuration(active)}</span>
                        <span className="text-right font-mono">{reels}</span>
                        <span className="text-right font-mono text-muted-foreground">{allActive > 0 ? formatPercent(active / allActive) : copy.popup.tiles.dash}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            </Block>
          )}
          <Block title={copy.app.blocks.slots}>
            <Density hours={model.hours} concentration={model.concentration} recurrence={model.recurrence} onSlot={(fromMin) => openDrawer(`slot:${fromMin}`)} />
          </Block>
          <Block title={copy.app.blocks.sleep} hint={copy.review.sleepHint}>
            <SleepEdge nights={model.nights.slice(-4)} median={model.offlineMedian} />
          </Block>
        </div>
      </div>
    </div>
  );
}
