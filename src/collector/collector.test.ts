import { describe, expect, test } from 'bun:test';

import { CHECKPOINT_MS, startCollector } from './collector';
import { createHarness, mountPlayer, savedVisits, type Harness } from './testSupport';
import { DEFAULT_MIRROR_CONFIG } from '../shared/mirror';
import { parseVisit } from '../shared/parseVisit';
import { spanTotal } from '../shared/visit';

const REEL_A = 'https://www.instagram.com/reels/AAAAAAA/';
const REEL_B = 'https://www.instagram.com/reels/BBBBBBB/';

async function playingReel(href = REEL_A) {
  const harness = createHarness();
  harness.document.location.href = href;
  const { video, player, controls } = mountPlayer(harness.document);
  const stop = startCollector('instagram', harness.env);
  await harness.settle();
  return { harness, video, player, controls, stop };
}

function lastVisit(harness: Harness) {
  return savedVisits(harness.sent).at(-1);
}

describe('startCollector', () => {
  test('an ordinary page sends nothing and opens no visit', async () => {
    const harness = createHarness();
    harness.document.location.href = 'https://www.instagram.com/';
    mountPlayer(harness.document);
    const stop = startCollector('instagram', harness.env);
    await harness.advance(10_000);
    expect(harness.sent).toEqual([]);
    stop();
    expect(harness.sent).toEqual([]);
  });

  test('a playing reel starts a visit after the focus check and checkpoints at most every two seconds', async () => {
    const { harness, stop } = await playingReel();
    expect(harness.sent[0]?.message.type).toBe('focus:check');
    await harness.advance(10_000);
    const visits = savedVisits(harness.sent);
    expect(visits.length).toBeGreaterThan(0);
    const ids = new Set(visits.map((visit) => visit.id));
    expect(ids.size).toBe(1);
    const saves = harness.sent.filter((entry) => entry.message.type === 'visit:save');
    const expectedMax = Math.ceil(10_000 / CHECKPOINT_MS) + 2;
    expect(saves.length).toBeLessThanOrEqual(expectedMax);
    const last = lastVisit(harness)!;
    expect(last.activeMs).toBeGreaterThanOrEqual(9_000);
    expect(last.activeMs).toBeLessThanOrEqual(10_000);
    expect(spanTotal(last.spans)).toBe(last.activeMs);
    for (const visit of visits) {
      expect(parseVisit(visit, harness.now())).toBeDefined();
    }
    stop();
  });

  test('switching reels and coming back makes three separate visits', async () => {
    const { harness, stop } = await playingReel();
    await harness.advance(3_000);
    harness.document.location.href = REEL_B;
    await harness.advance(3_000);
    harness.document.location.href = REEL_A;
    await harness.advance(3_000);
    const byId = new Map(savedVisits(harness.sent).map((visit) => [visit.id, visit]));
    expect(byId.size).toBe(3);
    const ordered = [...byId.values()].sort((a, b) => a.startedAt - b.startedAt);
    expect(ordered.map((visit) => visit.reelId)).toEqual(['AAAAAAA', 'BBBBBBB', 'AAAAAAA']);
    expect(ordered.map((visit) => visit.status)).toEqual(['completed', 'completed', 'open']);
    stop();
  });

  test('pausing stops the clock but keeps the visit; looping keeps it too', async () => {
    const { harness, video, stop } = await playingReel();
    await harness.advance(2_000);
    video.paused = true;
    harness.document.fire('pause', video);
    await harness.advance(5_000);
    video.paused = false;
    harness.document.fire('playing', video);
    await harness.advance(2_000);
    video.currentTime = 0;
    await harness.advance(2_000);
    stop();
    await harness.settle();
    const visits = savedVisits(harness.sent);
    expect(new Set(visits.map((visit) => visit.id)).size).toBe(1);
    const last = visits.at(-1)!;
    expect(last.activeMs).toBeGreaterThanOrEqual(5_000);
    expect(last.activeMs).toBeLessThanOrEqual(6_100);
    expect(last.spans.length).toBe(2);
  });

  test('a hidden tab snapshots immediately and counts nothing until it is visible again', async () => {
    const { harness, stop } = await playingReel();
    await harness.advance(2_000);
    const before = savedVisits(harness.sent).length;
    harness.document.visibilityState = 'hidden';
    harness.document.fire('visibilitychange');
    await harness.settle();
    expect(savedVisits(harness.sent).length).toBe(before + 1);
    await harness.advance(10_000);
    const hiddenSaves = savedVisits(harness.sent).length;
    harness.document.visibilityState = 'visible';
    harness.document.fire('visibilitychange');
    await harness.advance(2_000);
    stop();
    await harness.settle();
    const last = lastVisit(harness)!;
    expect(savedVisits(harness.sent).length).toBeGreaterThanOrEqual(hiddenSaves);
    expect(new Set(savedVisits(harness.sent).map((visit) => visit.id)).size).toBe(1);
    expect(last.activeMs).toBeLessThanOrEqual(4_500);
    expect(last.activeMs).toBeGreaterThanOrEqual(3_000);
  });

  test('leaving the page completes the visit', async () => {
    const { harness, stop } = await playingReel();
    await harness.advance(3_000);
    harness.window.fire('pagehide');
    await harness.settle();
    const last = lastVisit(harness)!;
    expect(last.status).toBe('completed');
    stop();
    expect(lastVisit(harness)!.status).toBe('completed');
  });

  test('stopping the collector marks an open visit interrupted and removes listeners', async () => {
    const { harness, stop } = await playingReel();
    await harness.advance(1_000);
    stop();
    await harness.settle();
    expect(lastVisit(harness)!.status).toBe('interrupted');
    expect(harness.document.listenerCount()).toBe(0);
  });

  test('a storm of media events does not multiply checkpoints', async () => {
    const { harness, video, stop } = await playingReel();
    await harness.advance(500);
    const before = savedVisits(harness.sent).length;
    for (let index = 0; index < 50; index++) {
      harness.document.fire('play', video);
      harness.document.fire('playing', video);
    }
    await harness.advance(100);
    expect(savedVisits(harness.sent).length - before).toBeLessThanOrEqual(1);
    stop();
  });

  test('buffering does not count', async () => {
    const { harness, video, stop } = await playingReel();
    await harness.advance(2_000);
    harness.document.fire('waiting', video);
    await harness.advance(3_000);
    harness.document.fire('playing', video);
    await harness.advance(1_000);
    stop();
    await harness.settle();
    const final = lastVisit(harness)!;
    expect(final.activeMs).toBeGreaterThanOrEqual(2_500);
    expect(final.activeMs).toBeLessThanOrEqual(3_100);
  });

  test('a frozen currentTime stops counting after the stall window', async () => {
    const { harness, video, stop } = await playingReel();
    await harness.advance(2_000);
    video.frozen = true;
    await harness.advance(6_000);
    stop();
    await harness.settle();
    const final = lastVisit(harness)!;
    expect(final.activeMs).toBeGreaterThanOrEqual(2_000);
    expect(final.activeMs).toBeLessThanOrEqual(3_600);
  });

  test('without a focus lease from the background nothing counts', async () => {
    const harness = createHarness();
    harness.document.location.href = REEL_A;
    mountPlayer(harness.document);
    harness.reply = (message) => (message.type === 'visit:save'
      ? { ok: true, focused: false, revision: message.visit.revision }
      : { ok: true, focused: false });
    const stop = startCollector('instagram', harness.env);
    await harness.advance(6_000);
    expect(savedVisits(harness.sent)).toEqual([]);
    const checks = harness.sent.filter((entry) => entry.message.type === 'focus:check');
    expect(checks.length).toBeGreaterThanOrEqual(2);
    expect(checks.length).toBeLessThanOrEqual(4);
    stop();
  });

  test('a background that rejects the visit permanently does not block the next reel', async () => {
    const { harness, stop } = await playingReel();
    harness.reply = (message) => {
      if (message.type === 'visit:save' && message.visit.reelId === 'AAAAAAA') {
        return { ok: false, code: 'invalid-request' };
      }
      if (message.type === 'visit:save') {
        return { ok: true, focused: true, revision: message.visit.revision };
      }
      return { ok: true, focused: true };
    };
    await harness.advance(3_000);
    harness.document.location.href = REEL_B;
    await harness.advance(3_000);
    const sentB = harness.sent.filter((entry) => entry.message.type === 'visit:save' && entry.message.visit.reelId === 'BBBBBBB');
    expect(sentB.length).toBeGreaterThan(0);
    const firstB = sentB[0]!.message;
    expect(firstB.type).toBe('visit:save');
    if (firstB.type === 'visit:save') {
      expect(firstB.droppedSinceAck).toBe(2);
    }
    stop();
  });
});

describe('visit kinematics and metadata', () => {
  test('entry route rides on the first visit only, from the referrer category', async () => {
    const harness = createHarness();
    harness.document.location.href = REEL_A;
    harness.document.referrer = 'https://www.instagram.com/';
    mountPlayer(harness.document);
    const stop = startCollector('instagram', harness.env);
    await harness.advance(3_000);
    harness.document.location.href = REEL_B;
    await harness.advance(3_000);
    const ordered = [...new Map(savedVisits(harness.sent).map((visit) => [visit.id, visit])).values()].sort((a, b) => a.startedAt - b.startedAt);
    expect(ordered[0]!.entry).toBe('feed');
    expect(ordered[1]!.entry).toBeUndefined();
    stop();
  });

  test('a reel that never played is a pass on the next visit; returning to the reel before is a scroll back', async () => {
    const { harness, video, stop } = await playingReel();
    await harness.advance(2_000);
    video.paused = true;
    harness.document.location.href = REEL_B;
    await harness.advance(2_000);
    harness.document.location.href = 'https://www.instagram.com/reels/CCCCCCC/';
    video.paused = false;
    harness.document.fire('playing', video);
    await harness.advance(2_000);
    harness.document.location.href = REEL_A;
    await harness.advance(2_000);
    const ordered = [...new Map(savedVisits(harness.sent).map((visit) => [visit.id, visit])).values()].sort((a, b) => a.startedAt - b.startedAt);
    expect(ordered.map((visit) => visit.reelId)).toEqual(['AAAAAAA', 'CCCCCCC', 'AAAAAAA']);
    expect(ordered[1]!.passes).toBe(1);
    expect(ordered[2]!.passes).toBeUndefined();
    expect(ordered[2]!.back).toBe(true);
    stop();
  });

  test('end cause: next reel, left the viewer, closed; rate and muted time are recorded', async () => {
    const { harness, video, stop } = await playingReel();
    video.muted = true;
    video.playbackRate = 1.5;
    await harness.advance(2_000);
    video.muted = false;
    await harness.advance(2_000);
    harness.document.location.href = REEL_B;
    await harness.advance(2_000);
    harness.document.location.href = 'https://www.instagram.com/';
    await harness.advance(1_000);
    harness.document.location.href = REEL_A;
    await harness.advance(2_000);
    harness.window.fire('pagehide');
    await harness.settle();
    const ordered = [...new Map(savedVisits(harness.sent).map((visit) => [visit.id, visit])).values()].sort((a, b) => a.startedAt - b.startedAt);
    expect(ordered.map((visit) => visit.endCause)).toEqual(['next', 'left', 'closed']);
    expect(ordered[0]!.rate).toBe(1.5);
    expect(ordered[0]!.mutedMs).toBeGreaterThan(1_000);
    expect(ordered[0]!.mutedMs).toBeLessThan(ordered[0]!.activeMs);
    stop();
  });

  test('v3 kinematics: loop wrap-around, seeking count, volume===0 mute, and SPA re-entry route', async () => {
    const { harness, video, stop } = await playingReel();
    video.duration = 10;
    video.volume = 0;
    video.currentTime = 8.6;
    await harness.advance(500);
    // Simulate wrap-around to start of reel (loop).
    video.currentTime = 0.2;
    await harness.advance(1_000);
    // Simulate manual scrub.
    harness.document.fire('seeking', video);
    await harness.advance(500);

    // Leave reels inside SPA and re-enter a new reel -> entry re-captured as 'feed'.
    harness.document.location.href = 'https://www.instagram.com/';
    await harness.advance(600);
    harness.document.location.href = REEL_B;
    await harness.advance(1_500);
    stop();
    await harness.settle();

    const ordered = [...new Map(savedVisits(harness.sent).map((visit) => [visit.id, visit])).values()].sort((a, b) => a.startedAt - b.startedAt);
    expect(ordered[0]!.loops).toBe(1);
    expect(ordered[0]!.seeks).toBe(1);
    expect(ordered[0]!.mutedMs).toBeGreaterThanOrEqual(1_500);
    expect(ordered[1]!.entry).toBe('feed');
  });

  test('TikTok vertical feed splits visits on DOM id change and on recycled/swapped video without DOM id', async () => {
    const harness = createHarness();
    harness.document.location.href = 'https://www.tiktok.com/foryou';
    const first = mountPlayer(harness.document);
    first.player.setAttribute('id', 'xgwrapper-0-7400000000000000001');
    const stop = startCollector('tiktok', harness.env);
    await harness.settle();
    await harness.advance(2_500);

    // Scroll to next TikTok card with a different xgwrapper id (URL stays /foryou).
    first.video.top = -200;
    const second = mountPlayer(harness.document);
    second.player.setAttribute('id', 'xgwrapper-0-7400000000000000002');
    await harness.advance(2_500);

    // Scroll to a third video with no DOM id at all -> still splits by video element identity.
    second.video.top = -200;
    const third = mountPlayer(harness.document);
    third.video.currentSrc = 'blob:https://www.tiktok.com/video-3';
    await harness.advance(2_500);

    stop();
    await harness.settle();

    const ordered = [...new Map(savedVisits(harness.sent).map((visit) => [visit.id, visit])).values()].sort((a, b) => a.startedAt - b.startedAt);
    expect(ordered).toHaveLength(3);
    expect(ordered.map((v) => v.platform)).toEqual(['tiktok', 'tiktok', 'tiktok']);
    expect(ordered.map((v) => v.reelId)).toEqual(['7400000000000000001', '7400000000000000002', undefined]);
    expect(ordered.map((v) => v.status)).toEqual(['completed', 'completed', 'interrupted']);
    for (const v of ordered) {
      expect(parseVisit(v, harness.now())).toBeDefined();
    }
  });

  test('unchecking a platform in Settings stops recording live and resumes when re-enabled', async () => {
    const { harness, stop } = await playingReel();
    await harness.advance(2_000);
    const beforeDisable = savedVisits(harness.sent).length;
    expect(beforeDisable).toBeGreaterThan(0);

    // Toggle Instagram off live via mirror:changed -> finishes open visit, then records nothing.
    harness.pushMirror({
      ...DEFAULT_MIRROR_CONFIG,
      platforms: { youtube: true, instagram: false, facebook: true, tiktok: true },
    });
    await harness.settle();
    const afterDisable = savedVisits(harness.sent).length;
    expect(savedVisits(harness.sent).at(-1)?.status).toBe('completed');
    await harness.advance(6_000);
    expect(savedVisits(harness.sent).length).toBe(afterDisable);

    // Re-enable Instagram -> starts a fresh visit.
    harness.pushMirror({
      ...DEFAULT_MIRROR_CONFIG,
      platforms: { youtube: true, instagram: true, facebook: true, tiktok: true },
    });
    await harness.advance(2_000);
    expect(savedVisits(harness.sent).length).toBeGreaterThan(afterDisable);
    stop();
  });
});
