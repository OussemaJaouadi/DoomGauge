// Trends: what changes across weeks. Real charts with reference lines, and a weekly table so the
// drift can be read as numbers, not guessed from a line.

import { median } from '../../analysis/classify';
import { rankCorrelation } from '../../analysis/weeks';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/table';
import { copy } from '../../copy';
import { formatAxisClock, formatDayShort, formatDuration, formatMinutes } from '../../format';
import { Notice } from '../../Notice';
import { Bars, Delta, durationTicks, Lines, Scatter, Shares, WeekShapes } from '../charts';
import { Block } from '../Instrument';
import type { PageProps } from '../router';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CLOCK_TICKS = [0, 360, 720, 1080, 1440];

function diff(current?: number, previous?: number): number | undefined {
  return current === undefined || previous === undefined ? undefined : current - previous;
}

function formatSpan(minutes: number): string {
  return formatDuration(minutes * 60_000);
}

export function TrendsPage({ model }: PageProps) {
  const weeks = model.weeks;
  const panels = copy.review.weeksPanels;
  const hints = copy.review.weeksHints;
  if (!weeks.enough) {
    return <Notice kind="empty" title={copy.review.weeksNeeds(weeks.recorded)} />;
  }
  const weekLabels = weeks.shares.map((week) => formatDayShort(week.fromDate));
  const drift = weeks.drift;
  const every = Math.max(1, Math.ceil(drift.length / 10));
  const rho = rankCorrelation(weeks.dose.map((point) => point.totalMs), weeks.dose.map((point) => point.nextFirstMin));
  const firstMedian = median(drift.map((point) => point.firstMin));
  const lastMedian = median(drift.map((point) => point.lastMin));
  const doseMax = Math.max(0, ...weeks.dose.map((point) => point.totalMs));
  const definedSimilarities = weeks.similarities.filter((value): value is number => value !== undefined);
  const meanSimilarity = definedSimilarities.length > 0 ? definedSimilarities.reduce((sum, value) => sum + value, 0) / definedSimilarities.length : undefined;
  const deltas = weeks.weekly.flatMap((week, index) => {
    const previous = weeks.weekly[index - 1];
    return [diff(week.firstMedian, previous?.firstMedian), diff(week.lastMedian, previous?.lastMedian), diff(week.spanMedian, previous?.spanMedian)].filter((value): value is number => value !== undefined).map(Math.abs);
  });
  const deltaScale = Math.max(1, ...deltas);
  return (
    <div className="flex flex-col gap-10">
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-2 xl:gap-x-12">
        <Block title={panels.weekday} hint={hints.weekday}>
          <Bars values={weeks.profile} labels={WEEKDAYS} format={formatDuration} area mean />
        </Block>
        <Block title={copy.review.weekShapes} hint={copy.review.weekShapesHint} aside={meanSimilarity === undefined ? undefined : `mean similarity ${meanSimilarity.toFixed(2)}`}>
          <WeekShapes weeks={weeks.shapes.map((week, index) => ({ label: weekLabels[index]!, hours: week.hours, similarity: index === 0 ? undefined : weeks.similarities[index - 1] }))} />
        </Block>
      </div>

      <Block title={panels.drift} hint={`${hints.drift} · thick line: 7-day rolling median · faint dots: each day · dashed: least-squares trend, a positive slope means later in the day · shaded band: ${copy.review.spanHint}`} aside={firstMedian !== undefined && lastMedian !== undefined ? `median first ${formatMinutes(firstMedian)} · median last ${formatMinutes(lastMedian)} · ${copy.review.span} ${formatSpan(lastMedian - firstMedian)}` : undefined}>
        <Lines
          series={[
            { name: 'first reel', color: 'var(--run)', values: drift.map((point) => point.firstMin) },
            { name: 'last reel', color: 'var(--night)', values: drift.map((point) => point.lastMin) },
          ]}
          labels={drift.map((point, index) => (index % every === 0 ? formatDayShort(point.date) : ''))}
          format={formatAxisClock}
          min={0}
          max={1560}
          ticks={CLOCK_TICKS}
          smooth={7}
          band={{ from: 0, to: 1, name: copy.review.span }}
          fit={(slopePerDay, name) => (Math.abs(slopePerDay * 7) < 1 ? copy.review.trendFlat(name) : copy.review.trend(name, slopePerDay * 7, slopePerDay * Math.max(0, drift.length - 1)))}
        />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>week</TableHead>
              <TableHead className="text-right">days</TableHead>
              <TableHead className="text-right">first</TableHead>
              <TableHead className="text-right">{copy.review.vsPrevious}</TableHead>
              <TableHead className="text-right">last</TableHead>
              <TableHead className="text-right">{copy.review.vsPrevious}</TableHead>
              <TableHead className="text-right">{copy.review.span}</TableHead>
              <TableHead className="text-right">{copy.review.vsPrevious}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {weeks.weekly.map((week, index) => {
              const previous = weeks.weekly[index - 1];
              return (
                <TableRow key={week.fromDate}>
                  <TableCell>{formatDayShort(week.fromDate)}</TableCell>
                  <TableCell className="text-right font-mono">{week.days}</TableCell>
                  <TableCell className="text-right font-mono">{week.firstMedian === undefined ? copy.popup.tiles.dash : formatMinutes(week.firstMedian)}</TableCell>
                  <TableCell className="text-right"><Delta minutes={diff(week.firstMedian, previous?.firstMedian)} scale={deltaScale} /></TableCell>
                  <TableCell className="text-right font-mono">{week.lastMedian === undefined ? copy.popup.tiles.dash : formatMinutes(week.lastMedian)}</TableCell>
                  <TableCell className="text-right"><Delta minutes={diff(week.lastMedian, previous?.lastMedian)} scale={deltaScale} /></TableCell>
                  <TableCell className="text-right font-mono">{week.spanMedian === undefined ? copy.popup.tiles.dash : formatSpan(week.spanMedian)}</TableCell>
                  <TableCell className="text-right"><Delta minutes={diff(week.spanMedian, previous?.spanMedian)} scale={deltaScale} /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Block>

      <div className="grid grid-cols-1 gap-10 xl:grid-cols-2 xl:gap-x-12">
        <Block title={panels.shares} hint={hints.shares}>
          <Shares weeks={weeks.shares.map((week, index) => ({ label: weekLabels[index]!, shares: week.shares }))} />
        </Block>
        <Block title={panels.dose} hint={hints.dose} aside={rho === undefined ? copy.review.tooFewPairs : copy.review.correlation(rho, weeks.dose.length)}>
          <Scatter
            points={weeks.dose.map((point) => ({ x: point.totalMs, y: point.nextFirstMin, label: formatDayShort(point.date) }))}
            xFormat={formatDuration}
            yFormat={formatAxisClock}
            xTicks={durationTicks(doseMax)}
            yTicks={CLOCK_TICKS}
            yMin={0}
            yMax={1440}
            xName="active that day"
            yName="first reel next morning"
          />
        </Block>
      </div>
    </div>
  );
}
