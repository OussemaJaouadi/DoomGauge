// Sessions: the timeline, what happens inside one, how they begin and end, returns.

import { END_CAUSES, ENTRY_ROUTES } from '../../../shared/visit';
import { copy } from '../../copy';
import { formatRate } from '../../format';
import { Endings } from '../../review/Endings';
import { InsideRuns } from '../../review/InsideRuns';
import { RunsTimeline } from '../../review/RunsTimeline';
import { Block } from '../Instrument';
import type { PageProps } from '../router';

function ShareRow({ label, parts, text, onOpen }: { label: string; parts: { share: number; className: string }[]; text: string; onOpen?: () => void }) {
  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag type={onOpen ? 'button' : undefined} onClick={onOpen} className={onOpen ? 'flex cursor-pointer items-center gap-3 rounded-sm text-left text-sm hover:underline' : 'flex items-center gap-3 text-sm'}>
      <span className="w-24 text-muted-foreground">{label}</span>
      <span className="flex h-3.5 w-full max-w-[300px] flex-none overflow-hidden rounded-sm" aria-hidden="true">{parts.map((part, index) => <span key={index} className={part.className} style={{ width: `${part.share * 100}%` }} />)}</span>
      <span>{text}</span>
    </Tag>
  );
}

export function RunsPage({ model, today, openDrawer, openDay }: PageProps) {
  const total = Math.max(1, model.runs.length);
  const entries = ENTRY_ROUTES.map((route, index) => ({ share: model.entries[route] / total, className: ['bg-ink-1', 'bg-ink-3', 'bg-ink-5'][index]! }));
  const causes = END_CAUSES.map((cause, index) => ({ share: model.endCauses[cause] / total, className: ['bg-ink-1', 'bg-ink-3', 'bg-ink-5', 'bg-ink-6'][index]! }));
  const knownEntries = total - model.entries.unknown;
  const knownCauses = total - model.endCauses.unknown;
  return (
    <div className="flex flex-col gap-8">
      <Block title={copy.app.blocks.sessions} hint={copy.review.footer.gap} aside={copy.review.runsHint(model.runs.length)}>
        <RunsTimeline days={model.days} today={today} onOpenDay={openDay} />
      </Block>
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2 xl:gap-x-12">
        <Block title={copy.app.blocks.inside} hint={copy.popup.dialogs.thirds} aside={copy.review.insideHint(model.anatomy?.runs ?? 0)}>
          <InsideRuns anatomy={model.anatomy} hops={model.hops} />
          <div className="text-sm"><span className="text-muted-foreground">{copy.app.hints.passes}: </span>{copy.app.passes(model.passes, formatRate(model.passes / total))}</div>
        </Block>
        <Block title={copy.app.blocks.beginEnd}>
          <div className="flex flex-col gap-3">
            <ShareRow label={copy.app.hints.entry} parts={entries} text={knownEntries === 0 ? copy.app.hints.unknownFacts : ENTRY_ROUTES.map((route) => `${copy.app.entry[route]} ${model.entries[route]}`).join(' · ')} />
            <ShareRow label={copy.app.hints.endCause} parts={causes} text={knownCauses === 0 ? copy.app.hints.unknownFacts : END_CAUSES.map((cause) => `${copy.app.endCause[cause]} ${model.endCauses[cause]}`).join(' · ')} />
          </div>
          <Endings endings={model.endings} rebounds={model.rebounds} total={model.runs.length} starts={model.starts} returns={model.returns} repeats={model.repeats} onReturns={(minutes) => openDrawer(`returns:${minutes}`)} onRepeats={() => openDrawer('repeats')} />
        </Block>
      </div>
    </div>
  );
}
