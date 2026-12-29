// Opaque zero-URL tab focus kinematics + unified cross-platform sitting spine.
// Never reads tab URLs or titles — operates strictly on integer tabIds and timestamps.

import type { LiveSittingSnapshot } from '../shared/messages';
import { REBOUND_MS } from '../shared/mirror';
import { isQuickSkip, type Platform, type Visit } from '../shared/visit';

const SWITCH_WINDOW_MS = 2 * 60_000;
const MAX_SWITCH_RING = 120;

interface TrackedVisit {
  id: string;
  platform: Platform;
  startedAt: number;
  end: number;
  activeMs: number;
  fastSkip: boolean;
}

export interface TabContext {
  /** Records a browser tab activation (tabId only, zero URL/title). Returns visitId if focus returned to origin tab. */
  onTabActivated(tabId: number, now: number): string | undefined;
  /** Marks a tab as a verified reel collector tab. */
  markReelTab(tabId: number): void;
  /** Removes closed tab references. */
  forgetTab(tabId: number): void;
  /** Last non-reel tab the user was on before entering reels (for Safe Exit Ramp). */
  previousNonReelTab(): number | undefined;
  /** Non-destructively peeks the switch-burst count that would attach if `visit` starts a new sitting. */
  peekSwitchBurst(visit: Visit, gapMs: number, now: number): number | undefined;
  /** Updates the unified cross-platform sitting spine and returns the current live snapshot. */
  recordVisit(visit: Visit, gapMs: number, now: number): LiveSittingSnapshot;
  /** Current unified sitting snapshot without mutating it. */
  currentSitting(gapMs: number, now: number): LiveSittingSnapshot | undefined;
}

export function createTabContext(): TabContext {
  const reelTabs = new Set<number>();
  const switchTimestamps: number[] = [];
  let lastNonReelTabId: number | undefined;
  let sittingOriginTabId: number | undefined;
  let sittingLastVisitId: string | undefined;
  let inReelTab = false;

  // Unified cross-platform sitting state (YT -> IG -> FB).
  let sittingId = 0;
  let sittingVisits = new Map<string, TrackedVisit>();
  let sittingLastEnd = 0;
  let previousSittingEnd = 0;
  let sittingReboundMs: number | undefined;
  let sittingSwitchBurst: number | undefined;

  function pruneSwitches(now: number): void {
    const cutoff = now - SWITCH_WINDOW_MS;
    while (switchTimestamps.length > 0 && switchTimestamps[0]! < cutoff) {
      switchTimestamps.shift();
    }
  }

  function buildSnapshot(): LiveSittingSnapshot {
    const ordered = [...sittingVisits.values()].sort((a, b) => a.startedAt - b.startedAt);
    let activeMs = 0;
    let fastSkips = 0;
    let fastSkipStreak = 0;
    const platforms: Platform[] = [];
    let hops = 0;
    for (const item of ordered) {
      activeMs += item.activeMs;
      if (item.fastSkip) {
        fastSkips += 1;
        fastSkipStreak += 1;
      } else {
        fastSkipStreak = 0;
      }
      const prev = platforms[platforms.length - 1];
      if (prev !== item.platform) {
        if (prev !== undefined) hops += 1;
        platforms.push(item.platform);
      }
    }
    const snap: LiveSittingSnapshot = {
      sittingId,
      activeMs,
      reels: ordered.length,
      fastSkips,
      fastSkipStreak,
      hops,
      platforms,
    };
    if (sittingReboundMs !== undefined) snap.reboundMs = sittingReboundMs;
    if (sittingSwitchBurst !== undefined) snap.switchBurst = sittingSwitchBurst;
    return snap;
  }

  return {
    onTabActivated(tabId, now) {
      if (reelTabs.has(tabId)) {
        inReelTab = true;
        return undefined;
      }
      let returnedVisitId: string | undefined;
      if (inReelTab && sittingOriginTabId !== undefined && tabId === sittingOriginTabId && sittingLastVisitId) {
        returnedVisitId = sittingLastVisitId;
        sittingLastVisitId = undefined;
      }
      inReelTab = false;
      lastNonReelTabId = tabId;
      pruneSwitches(now);
      switchTimestamps.push(now);
      if (switchTimestamps.length > MAX_SWITCH_RING) {
        switchTimestamps.shift();
      }
      return returnedVisitId;
    },

    markReelTab(tabId) {
      reelTabs.add(tabId);
      inReelTab = true;
    },

    forgetTab(tabId) {
      reelTabs.delete(tabId);
      if (lastNonReelTabId === tabId) lastNonReelTabId = undefined;
      if (sittingOriginTabId === tabId) sittingOriginTabId = undefined;
    },

    previousNonReelTab() {
      return lastNonReelTabId;
    },

    peekSwitchBurst(visit, gapMs, now) {
      const isNewSitting = sittingId === 0
        || (sittingLastEnd > 0 && visit.startedAt - sittingLastEnd > gapMs && !sittingVisits.has(visit.id));
      if (!isNewSitting) return undefined;
      pruneSwitches(now);
      return switchTimestamps.length > 0 ? switchTimestamps.length : undefined;
    },

    recordVisit(visit, gapMs, now) {
      const end = visit.startedAt + visit.endedOffset;
      const isNewSitting = sittingId === 0
        || (sittingLastEnd > 0 && visit.startedAt - sittingLastEnd > gapMs && !sittingVisits.has(visit.id));
      if (isNewSitting) {
        if (sittingLastEnd > 0) {
          previousSittingEnd = sittingLastEnd;
          const gap = visit.startedAt - previousSittingEnd;
          sittingReboundMs = gap > 0 && gap <= REBOUND_MS ? gap : undefined;
        }
        sittingId += 1;
        sittingVisits = new Map();
        sittingOriginTabId = lastNonReelTabId;
        pruneSwitches(now);
        sittingSwitchBurst = switchTimestamps.length > 0 ? switchTimestamps.length : undefined;
      }
      sittingVisits.set(visit.id, {
        id: visit.id,
        platform: visit.platform,
        startedAt: visit.startedAt,
        end,
        activeMs: visit.activeMs,
        fastSkip: isQuickSkip(visit),
      });
      sittingLastEnd = Math.max(sittingLastEnd, end);
      sittingLastVisitId = visit.id;
      return buildSnapshot();
    },

    currentSitting(gapMs, now) {
      if (sittingId === 0 || sittingVisits.size === 0) return undefined;
      if (now - sittingLastEnd > gapMs) return undefined;
      return buildSnapshot();
    },
  };
}
