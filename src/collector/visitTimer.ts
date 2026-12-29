// Measures one visit on a single clock domain. The wall clock is read once for `startedAt`;
// every other number is an integer offset from the monotonic clock, so the span sum always
// equals `activeMs` exactly. The wall clock only gates continuity across sleep and clock jumps.

import { MAX_VIDEO_MS } from '../shared/messages';
import {
  MAX_LOOPS,
  MAX_PASSES,
  MAX_RATE,
  MAX_SEEKS,
  MAX_SWITCH_BURST,
  MIN_RATE,
  type EndCause,
  type EntryRoute,
  type Platform,
  type Visit,
  type VisitStatus,
} from '../shared/visit';

/** Two samples further apart than this are not continuous; the gap adds nothing. */
export const MAX_SAMPLE_GAP_MS = 1500;
/** Wall and monotonic deltas disagreeing by more than this means the machine slept or the clock jumped. */
export const CLOCK_TOLERANCE_MS = 250;

export type SampleResult = 'unchanged' | 'changed';

/** Facts about the player at a sample (R20 / v3). */
export interface MediaFacts {
  muted?: boolean;
  rate?: number;
}

/** Facts known when a visit begins (R20 / v3). */
export interface BeginFacts {
  passes?: number;
  back?: boolean;
  entry?: EntryRoute;
  switchBurst?: number;
}

export class VisitTimer {
  private visit: Visit | undefined;
  private monoAtStart = 0;
  private lastOffset = 0;
  private lastWall = 0;
  private wasEligible = false;
  private wasMuted = false;

  constructor(
    private readonly mono: () => number = () => performance.now(),
    private readonly wall: () => number = () => Date.now(),
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  get current(): Visit | undefined {
    return this.visit;
  }

  /** Starts a visit at revision 0. Call `finish` first if one is open. */
  begin(platform: Platform, reelId: string | undefined, facts: BeginFacts = {}): void {
    const startedAt = Math.round(this.wall());
    this.monoAtStart = this.mono();
    const visit: Visit = {
      id: this.newId(),
      platform,
      startedAt,
      endedOffset: 0,
      activeMs: 0,
      spans: [],
      revision: 0,
      status: 'open',
    };
    if (reelId !== undefined) visit.reelId = reelId;
    if (facts.passes !== undefined && facts.passes > 0) visit.passes = Math.min(MAX_PASSES, Math.round(facts.passes));
    if (facts.back) visit.back = true;
    if (facts.entry !== undefined) visit.entry = facts.entry;
    if (facts.switchBurst !== undefined && facts.switchBurst > 0) {
      visit.switchBurst = Math.min(MAX_SWITCH_BURST, Math.round(facts.switchBurst));
    }
    this.visit = visit;
    this.lastOffset = 0;
    this.lastWall = startedAt;
    this.wasEligible = false;
    this.wasMuted = false;
  }

  recordLoop(): void {
    if (!this.visit) return;
    this.visit.loops = Math.min(MAX_LOOPS, (this.visit.loops ?? 0) + 1);
  }

  recordSeek(): void {
    if (!this.visit) return;
    this.visit.seeks = Math.min(MAX_SEEKS, (this.visit.seeks ?? 0) + 1);
  }

  /**
   * Records whether playback counted since the previous sample. Returns `'changed'` when
   * eligibility flipped, which is when a checkpoint is worth sending promptly.
   */
  sample(eligible: boolean, videoMs?: number, media: MediaFacts = {}): SampleResult {
    const visit = this.visit;
    if (!visit) return 'unchanged';
    const offset = Math.max(this.lastOffset, Math.round(this.mono() - this.monoAtStart));
    const now = this.wall();
    const delta = offset - this.lastOffset;
    const wallDelta = now - this.lastWall;
    const continuous = delta > 0
      && delta <= MAX_SAMPLE_GAP_MS
      && Math.abs(wallDelta - delta) <= CLOCK_TOLERANCE_MS;

    const changed = eligible !== this.wasEligible;
    if (this.wasEligible && continuous) {
      const last = visit.spans.at(-1);
      if (last && last.to === this.lastOffset) {
        last.to = offset;
      } else {
        visit.spans.push({ from: this.lastOffset, to: offset });
      }
      visit.activeMs += delta;
      // Attribute mute to the state that held during this interval (fallback to current sample if first).
      if (this.wasMuted || media.muted) {
        visit.mutedMs = Math.min(visit.activeMs, (visit.mutedMs ?? 0) + delta);
      }
    }
    if (eligible && media.rate !== undefined && Number.isFinite(media.rate)) {
      const rounded = Math.round(media.rate * 100) / 100;
      if (rounded >= MIN_RATE && rounded <= MAX_RATE) {
        visit.rate = Math.max(visit.rate ?? 0, rounded);
      }
    }
    visit.endedOffset = offset;
    if (videoMs !== undefined && Number.isFinite(videoMs)) {
      const rounded = Math.round(videoMs);
      if (rounded >= 1 && rounded <= MAX_VIDEO_MS) visit.videoMs = rounded;
    }
    this.lastOffset = offset;
    this.lastWall = now;
    this.wasEligible = eligible;
    this.wasMuted = eligible && Boolean(media.muted);
    return changed ? 'changed' : 'unchanged';
  }

  /** Bumps the revision and returns a detached copy to send. */
  snapshot(): Visit | undefined {
    if (!this.visit) return undefined;
    this.visit.revision += 1;
    return structuredClone(this.visit);
  }

  /** Closes the visit with a final sample and returns its last snapshot. */
  finish(status: Exclude<VisitStatus, 'open'>, endCause?: EndCause): Visit | undefined {
    if (!this.visit) return undefined;
    this.sample(false);
    this.visit.status = status;
    if (status === 'completed' && endCause !== undefined) {
      this.visit.endCause = endCause;
    }
    const final = this.snapshot();
    this.visit = undefined;
    this.wasEligible = false;
    this.wasMuted = false;
    return final;
  }
}
