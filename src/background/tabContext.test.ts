import { describe, expect, test } from 'bun:test';

import { createTabContext } from './tabContext';
import { NOW, visitFixture } from './testSupport';

describe('TabContext (opaque zero-URL kinematics + unified sitting spine)', () => {
  test('tracks non-reel switch burst, previous non-reel tab, and return-to-same-tab without URLs', () => {
    const ctx = createTabContext();
    ctx.onTabActivated(10, NOW - 40_000);
    ctx.onTabActivated(11, NOW - 20_000);
    ctx.onTabActivated(12, NOW - 5_000);
    expect(ctx.previousNonReelTab()).toBe(12);

    ctx.markReelTab(20);
    const v1 = visitFixture({ startedAt: NOW, platform: 'youtube', activeMs: 4000, endedOffset: 4000, spans: [{ from: 0, to: 4000 }] });
    const snap1 = ctx.recordVisit(v1, 180_000, NOW + 4000);
    expect(snap1.switchBurst).toBe(3);
    expect(snap1.hops).toBe(0);

    // Cross-platform hop YT -> IG inside the same sitting.
    const v2 = visitFixture({ startedAt: NOW + 10_000, platform: 'instagram', activeMs: 2000, endedOffset: 2000, spans: [{ from: 0, to: 2000 }], status: 'completed' });
    const snap2 = ctx.recordVisit(v2, 180_000, NOW + 12_000);
    expect(snap2.sittingId).toBe(snap1.sittingId);
    expect(snap2.activeMs).toBe(6000);
    expect(snap2.hops).toBe(1);
    expect(snap2.fastSkips).toBe(1);

    // Returning to originating non-reel tab (12) reports the sitting's last visit id.
    expect(ctx.onTabActivated(12, NOW + 15_000)).toBe(v2.id);
    // Second activation doesn't double-fire.
    expect(ctx.onTabActivated(12, NOW + 16_000)).toBeUndefined();
  });
});
