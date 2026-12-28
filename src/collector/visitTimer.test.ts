import { describe, expect, test } from 'bun:test';

import { CLOCK_TOLERANCE_MS, MAX_SAMPLE_GAP_MS, VisitTimer } from './visitTimer';
import { parseVisit } from '../shared/parseVisit';
import { spanTotal } from '../shared/visit';

const START_WALL = 1_760_000_000_000;

/** Integer wall clock, fractional monotonic clock, like a real browser. */
function clocks(initialMono = 1000.333) {
  let mono = initialMono;
  let wall = START_WALL;
  return {
    mono: () => mono,
    wall: () => wall,
    advance(ms: number, monoJitter = 0) {
      mono += ms + monoJitter;
      wall += ms;
    },
    jumpWall(ms: number) {
      wall += ms;
    },
  };
}

describe('VisitTimer', () => {
  test('C1 regression: ten minutes of jittery sampling keeps activeMs equal to the span sum', () => {
    const clock = clocks();
    const timer = new VisitTimer(clock.mono, clock.wall, () => '3b241101-e2bb-4255-8caf-4136c566a962');
    timer.begin('youtube', 'abc');
    timer.sample(true);
    const jitters = [0.333, -0.333, 0.777, -0.777, 0.05, -0.05, 0.499, -0.499];
    for (let step = 1; step <= 1200; step++) {
      clock.advance(500, jitters[step % jitters.length]!);
      timer.sample(true);
      if (step % 4 === 0) {
        const snapshot = timer.snapshot()!;
        expect(spanTotal(snapshot.spans)).toBe(snapshot.activeMs);
        expect(parseVisit(snapshot, clock.wall())).toBeDefined();
      }
    }
    const visit = timer.current!;
    expect(visit.spans).toHaveLength(1);
    expect(visit.activeMs).toBeGreaterThanOrEqual(600_000 - 2);
    expect(visit.activeMs).toBeLessThanOrEqual(600_000 + 2);
    expect(Number.isInteger(visit.activeMs)).toBe(true);
    expect(Number.isInteger(visit.endedOffset)).toBe(true);
  });

  test('time only counts between two eligible samples', () => {
    const clock = clocks();
    const timer = new VisitTimer(clock.mono, clock.wall);
    timer.begin('instagram', 'r1');
    expect(timer.sample(true)).toBe('changed');
    clock.advance(500);
    expect(timer.sample(true)).toBe('unchanged');
    clock.advance(500);
    expect(timer.sample(true)).toBe('unchanged');
    expect(timer.sample(false)).toBe('changed');
    clock.advance(5_000);
    expect(timer.sample(false)).toBe('unchanged');
    clock.advance(500);
    expect(timer.sample(true)).toBe('changed');
    clock.advance(500);
    expect(timer.sample(true)).toBe('unchanged');
    const visit = timer.current!;
    expect(visit.spans).toEqual([{ from: 0, to: 1_000 }, { from: 6_500, to: 7_000 }]);
    expect(visit.activeMs).toBe(1_500);
    expect(visit.endedOffset).toBe(7_000);
  });

  test('a gap longer than the sample limit adds nothing and opens a new span', () => {
    const clock = clocks();
    const timer = new VisitTimer(clock.mono, clock.wall);
    timer.begin('facebook', 'f1');
    timer.sample(true);
    clock.advance(500);
    timer.sample(true);
    clock.advance(MAX_SAMPLE_GAP_MS + 1);
    timer.sample(true);
    clock.advance(500);
    timer.sample(true);
    expect(timer.current!.spans).toEqual([{ from: 0, to: 500 }, { from: 2_001, to: 2_501 }]);
    expect(timer.current!.activeMs).toBe(1_000);
  });

  test('a wall clock jump (sleep) adds nothing', () => {
    const clock = clocks();
    const timer = new VisitTimer(clock.mono, clock.wall);
    timer.begin('youtube', 'y');
    timer.sample(true);
    clock.advance(500);
    clock.jumpWall(CLOCK_TOLERANCE_MS + 1);
    timer.sample(true);
    clock.advance(500);
    timer.sample(true);
    expect(timer.current!.activeMs).toBe(500);
    clock.advance(500);
    clock.jumpWall(-3_600_000);
    timer.sample(true);
    expect(timer.current!.activeMs).toBe(500);
  });

  test('snapshots increase the revision and are detached copies', () => {
    const clock = clocks();
    const timer = new VisitTimer(clock.mono, clock.wall);
    timer.begin('youtube', 'y');
    const first = timer.snapshot()!;
    const second = timer.snapshot()!;
    expect(first.revision).toBe(1);
    expect(second.revision).toBe(2);
    first.spans.push({ from: 0, to: 1 });
    expect(timer.current!.spans).toEqual([]);
  });

  test('finish closes the last span, sets the status and clears the visit', () => {
    const clock = clocks();
    const timer = new VisitTimer(clock.mono, clock.wall);
    timer.begin('youtube', 'y');
    timer.sample(true, 12_345.6);
    clock.advance(500);
    const final = timer.finish('completed')!;
    expect(final.status).toBe('completed');
    expect(final.spans).toEqual([{ from: 0, to: 500 }]);
    expect(final.activeMs).toBe(500);
    expect(final.videoMs).toBe(12_346);
    expect(final.revision).toBe(1);
    expect(timer.current).toBeUndefined();
    expect(timer.finish('interrupted')).toBeUndefined();
  });

  test('startedAt is an integer and reelId is omitted when unknown', () => {
    const clock = clocks();
    const timer = new VisitTimer(clock.mono, () => clock.wall() + 0.4);
    timer.begin('youtube', undefined);
    expect(Number.isInteger(timer.current!.startedAt)).toBe(true);
    expect('reelId' in timer.current!).toBe(false);
  });

  test('ignores out-of-contract rate/videoMs and clamps passes so parseVisit never rejects', () => {
    const clock = clocks();
    const timer = new VisitTimer(clock.mono, clock.wall, () => '3b241101-e2bb-4255-8caf-4136c566a962');
    timer.begin('youtube', 'abc', { passes: 99_999 });
    timer.sample(true, 0.2, { rate: 0.1 });
    clock.advance(500);
    timer.sample(true, 999_999_999, { rate: 32 });
    clock.advance(500);
    timer.sample(true, 15_000, { rate: 1.5 });
    const snapshot = timer.snapshot()!;
    expect(snapshot.passes).toBe(10_000);
    expect(snapshot.rate).toBe(1.5);
    expect(snapshot.videoMs).toBe(15_000);
    expect(parseVisit(snapshot, clock.wall())).toBeDefined();
  });
});
