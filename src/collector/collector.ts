// Runs in the page. Watches the reel player, measures focused playback with VisitTimer,
// and hands snapshots to the Outbox. Every browser dependency comes through the
// environment so the whole loop can run against fakes in tests.

import { findReel, type ReelCandidate, type Viewport } from './detector';
import { createReelMirror } from './mirror';
import { Outbox } from './outbox';
import { VisitTimer } from './visitTimer';
import { failure, isResponse, type Request, type Response } from '../shared/messages';
import { parseMirrorConfig } from '../shared/mirror';
import { platformForUrl, reelIdFromUrl } from '../shared/platforms';
import type { EndCause, EntryRoute, Platform, VisitStatus } from '../shared/visit';

export const SAMPLE_MS = 500;
/** Periodic snapshot while playback counts. */
export const CHECKPOINT_MS = 2000;
/** Coalescing delay for snapshots triggered by eligibility changes. */
export const TRANSITION_DELAY_MS = 250;
/** How long a background "this tab is focused" answer stays valid. */
export const FOCUS_LEASE_MS = 5000;
export const FOCUS_RECHECK_MS = 2000;
export const SEND_TIMEOUT_MS = 3000;
/** Playback whose `currentTime` has not moved for this long is treated as buffering. */
const STALL_MS = 1000;
const MIRROR_GAP_MS = 180_000;
const MIRROR_REFRESH_MS = 5 * 60_000;
const MIRROR_SKIP_MS = 10_000;

/** Referrer host category (R20): same platform is the feed, none is a link, anything else external. */
export function entryRouteFor(platform: Platform, referrer: string): EntryRoute {
  if (referrer === '') {
    return 'link';
  }
  return platformForUrl(referrer) === platform ? 'feed' : 'external';
}

const MEDIA_EVENTS = ['play', 'playing', 'pause', 'waiting', 'seeking', 'seeked', 'ended', 'emptied'] as const;

type TimerHandle = unknown;

export interface CollectorEnvironment {
  document: Document;
  window: Window;
  viewport: () => Viewport;
  send: (message: Request) => Promise<unknown>;
  mono: () => number;
  wall: () => number;
  setTimeout: (callback: () => void, ms: number) => TimerHandle;
  clearTimeout: (handle: TimerHandle) => void;
  setInterval: (callback: () => void, ms: number) => TimerHandle;
  clearInterval: (handle: TimerHandle) => void;
  MutationObserver: typeof MutationObserver;
  IntersectionObserver: typeof IntersectionObserver;
  isVideo: (node: unknown) => node is HTMLVideoElement;
}

export function browserEnvironment(): CollectorEnvironment {
  return {
    document,
    window,
    viewport: () => ({ width: innerWidth, height: innerHeight }),
    send: (message) => chrome.runtime.sendMessage(message),
    mono: () => performance.now(),
    wall: () => Date.now(),
    setTimeout: (callback, ms) => setTimeout(callback, ms),
    clearTimeout: (handle) => clearTimeout(handle as number),
    setInterval: (callback, ms) => setInterval(callback, ms),
    clearInterval: (handle) => clearInterval(handle as number),
    MutationObserver,
    IntersectionObserver,
    isVideo: (node): node is HTMLVideoElement => node instanceof HTMLVideoElement,
  };
}

/** Sends one message; every failure mode becomes a transient failure response. */
export function sendWithTimeout(env: CollectorEnvironment, message: Request): Promise<Response> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (response: Response) => {
      if (!settled) {
        settled = true;
        env.clearTimeout(handle);
        resolve(response);
      }
    };
    const handle = env.setTimeout(() => finish(failure('timeout')), SEND_TIMEOUT_MS);
    let attempt: Promise<unknown>;
    try {
      attempt = Promise.resolve(env.send(message));
    } catch (cause) {
      attempt = Promise.reject(cause);
    }
    attempt.then(
      (value) => finish(isResponse(value) ? value : failure('background-unavailable', 'No reply.')),
      (cause: unknown) => finish(failure('background-unavailable', String(cause))),
    );
  });
}

function durationMs(video: HTMLVideoElement): number | undefined {
  const seconds = video.duration;
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
}

export function startCollector(platform: Platform, env: CollectorEnvironment = browserEnvironment()): () => void {
  const doc = env.document;
  const timer = new VisitTimer(env.mono, env.wall);
  let stopped = false;

  // Focus lease granted by the background.
  let focused = false;
  let leaseUntil = 0;
  let lastFocusCheck = -Infinity;
  let focusCheckBusy = false;

  // Snapshot scheduling.
  let lastSnapshotAt = -Infinity;
  let transitionHandle: TimerHandle | undefined;

  // Media state.
  const buffering = new WeakSet<HTMLVideoElement>();
  const mirror = createReelMirror(platform, doc, env.window);
  let sittingId = 0;
  let sittingBaseMs = 0;
  let sittingReels = 0;
  let sittingSkipped = 0;
  let sittingLastWall = 0;
  let lastMirrorFetch = -Infinity;
  let mirrorFetchBusy = false;

  function refreshMirrorConfig(): void {
    const monoNow = env.mono();
    if (mirrorFetchBusy || monoNow - lastMirrorFetch < MIRROR_REFRESH_MS) {
      return;
    }
    mirrorFetchBusy = true;
    lastMirrorFetch = monoNow;
    void sendWithTimeout(env, { type: 'mirror:get' }).then((response) => {
      mirrorFetchBusy = false;
      if (!stopped && response.ok && 'config' in response) {
        const parsed = parseMirrorConfig(response.config);
        if (parsed) {
          mirror.setConfig(parsed);
        }
      }
    });
  }
  let progress: { video: HTMLVideoElement; time: number; at: number } | undefined;

  // Shape 2 facts (R20): the first visit after this page load carries the entry route; a route
  // that never produced a visit is a pass; the reel before the previous visit marks a scroll back.
  let entry: EntryRoute | undefined = entryRouteFor(platform, doc.referrer ?? '');
  let lastRouteId: string | undefined;
  let pendingRoute: string | undefined;
  let passes = 0;
  const recentReels: (string | undefined)[] = [];
  let endedSeen = false;

  const outbox = new Outbox(
    (visit, droppedSinceAck) => sendWithTimeout(env, { type: 'visit:save', visit, droppedSinceAck }),
    (ack) => grantLease(ack.focused),
    env.wall,
  );

  function grantLease(isFocused: boolean): void {
    focused = isFocused;
    leaseUntil = env.wall() + FOCUS_LEASE_MS;
  }

  function leaseValid(): boolean {
    return focused && env.wall() < leaseUntil;
  }

  function requestFocusCheck(): void {
    const now = env.wall();
    if (focusCheckBusy || now - lastFocusCheck < FOCUS_RECHECK_MS) {
      return;
    }
    focusCheckBusy = true;
    lastFocusCheck = now;
    void sendWithTimeout(env, { type: 'focus:check' }).then((response) => {
      focusCheckBusy = false;
      if (stopped || !response.ok || !('focused' in response)) {
        return;
      }
      grantLease(response.focused);
      tick();
    });
  }

  function pageActive(): boolean {
    return doc.visibilityState === 'visible' && doc.hasFocus();
  }

  function isPlaying(video: HTMLVideoElement): boolean {
    return !video.paused && !video.ended && !video.seeking && video.readyState >= 3 && !buffering.has(video);
  }

  function stalled(video: HTMLVideoElement): boolean {
    const now = env.mono();
    const time = video.currentTime;
    if (!Number.isFinite(time)) {
      return true;
    }
    if (!progress || progress.video !== video || progress.time !== time) {
      progress = { video, time, at: now };
      return false;
    }
    return now - progress.at > STALL_MS;
  }

  function eligible(video: HTMLVideoElement): boolean {
    if (!pageActive()) {
      return false;
    }
    if (!isPlaying(video)) {
      progress = undefined;
      return false;
    }
    if (stalled(video)) {
      return false;
    }
    if (!leaseValid()) {
      requestFocusCheck();
      return false;
    }
    return true;
  }

  function cancelTransition(): void {
    if (transitionHandle !== undefined) {
      env.clearTimeout(transitionHandle);
      transitionHandle = undefined;
    }
  }

  function snapshotNow(): void {
    cancelTransition();
    const snapshot = timer.snapshot();
    if (!snapshot) {
      return;
    }
    outbox.put(snapshot);
    lastSnapshotAt = env.mono();
    void outbox.flush();
  }

  function snapshotSoon(): void {
    if (transitionHandle !== undefined || !timer.current) {
      return;
    }
    transitionHandle = env.setTimeout(() => {
      transitionHandle = undefined;
      snapshotNow();
    }, TRANSITION_DELAY_MS);
  }

  function finishVisit(status: Exclude<VisitStatus, 'open'>, endCause?: EndCause): void {
    cancelTransition();
    const final = timer.finish(status, endCause);
    if (!final) {
      return;
    }
    sittingBaseMs += final.activeMs;
    if (final.activeMs < MIRROR_SKIP_MS) {
      sittingSkipped += 1;
    }
    sittingLastWall = env.wall();
    recentReels.unshift(final.reelId);
    recentReels.length = Math.min(recentReels.length, 2);
    endedSeen = false;
    outbox.put(final);
    lastSnapshotAt = env.mono();
    if (outbox.busy) {
      // A checkpoint is in flight and the page may be unloading: post the final state directly too.
      void sendWithTimeout(env, { type: 'visit:save', visit: final, droppedSinceAck: 0 });
    }
    void outbox.flush();
  }

  let cachedUrl: string | undefined;
  let cachedRouteId: string | undefined;
  let observing = false;

  function currentRouteId(): string | undefined {
    const href = doc.location.href;
    if (href !== cachedUrl) {
      cachedUrl = href;
      cachedRouteId = reelIdFromUrl(platform, href);
    }
    return cachedRouteId;
  }

  function setObserving(active: boolean): void {
    if (active === observing) {
      return;
    }
    observing = active;
    if (active) {
      mutations.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
      syncVideos();
    } else {
      mutations.disconnect();
      intersections.disconnect();
      observed.clear();
    }
  }

  function tick(): void {
    if (stopped) {
      return;
    }
    const routeId = currentRouteId();
    setObserving(routeId !== undefined);
    if (routeId !== lastRouteId) {
      if (pendingRoute !== undefined) {
        passes += 1;
      }
      pendingRoute = routeId;
      lastRouteId = routeId;
    }
    const current = timer.current;
    if (current && current.reelId !== routeId) {
      finishVisit('completed', routeId === undefined ? 'left' : endedSeen ? 'ended' : 'next');
    }
    const candidate: ReelCandidate | undefined = routeId ? findReel(platform, doc, env.viewport()) : undefined;
    if (!candidate) {
      progress = undefined;
      if (timer.current && timer.sample(false) === 'changed') {
        snapshotSoon();
      }
      mirror.update({
        onReel: routeId !== undefined,
        activeMs: sittingBaseMs + (timer.current?.activeMs ?? 0),
        reels: sittingReels,
        skipped: sittingSkipped,
        nowMs: env.wall(),
        sittingId,
      });
      flushIfReady();
      return;
    }
    const counts = eligible(candidate.video);
    if (counts) {
      refreshMirrorConfig();
    }
    if (!timer.current && counts) {
      const nowWall = env.wall();
      if (sittingLastWall === 0 || nowWall - sittingLastWall > MIRROR_GAP_MS) {
        sittingId += 1;
        sittingBaseMs = 0;
        sittingReels = 0;
        sittingSkipped = 0;
      }
      sittingReels += 1;
      sittingLastWall = nowWall;
      const facts: { passes?: number; back?: boolean; entry?: EntryRoute } = { passes };
      if (recentReels[1] !== undefined && recentReels[1] === candidate.reelId) {
        facts.back = true;
      }
      if (entry !== undefined) {
        facts.entry = entry;
        entry = undefined;
      }
      timer.begin(platform, candidate.reelId, facts);
      passes = 0;
      pendingRoute = undefined;
    }
    if (timer.current) {
      if (candidate.video.ended) {
        endedSeen = true;
      }
      const result = timer.sample(counts, durationMs(candidate.video), { muted: candidate.video.muted, rate: candidate.video.playbackRate });
      if (timer.current.revision === 0) {
        snapshotNow();
      } else if (result === 'changed') {
        snapshotSoon();
      } else if (counts && env.mono() - lastSnapshotAt >= CHECKPOINT_MS) {
        snapshotNow();
      }
      sittingLastWall = env.wall();
      mirror.update({
        onReel: true,
        activeMs: sittingBaseMs + timer.current.activeMs,
        reels: sittingReels,
        skipped: sittingSkipped,
        nowMs: sittingLastWall,
        sittingId,
      });
    }
    flushIfReady();
  }

  function flushIfReady(): void {
    if (outbox.hasReady()) {
      void outbox.flush();
    }
  }

  function onMedia(event: Event): void {
    const target = event.target;
    if (env.isVideo(target)) {
      if (event.type === 'waiting') {
        buffering.add(target);
      }
      if (event.type === 'playing' || event.type === 'seeked') {
        buffering.delete(target);
      }
    }
    if (!observing && !timer.current && currentRouteId() === undefined) {
      return;
    }
    tick();
  }

  function onVisibility(): void {
    tick();
    if (doc.visibilityState !== 'visible') {
      snapshotNow();
    }
  }

  function onBlur(): void {
    tick();
    snapshotNow();
  }

  function onResume(): void {
    tick();
  }

  function onPageHide(): void {
    finishVisit('completed', 'closed');
  }

  const subscriptions: [EventTarget, string, EventListener, boolean][] = [
    ...MEDIA_EVENTS.map((name): [EventTarget, string, EventListener, boolean] => [doc, name, onMedia, true]),
    [doc, 'visibilitychange', onVisibility, false],
    [env.window, 'blur', onBlur, false],
    [env.window, 'focus', onResume, false],
    [env.window, 'pageshow', onResume, false],
    [env.window, 'pagehide', onPageHide, false],
    [env.window, 'popstate', onResume, false],
  ];
  if (platform === 'youtube') {
    subscriptions.push([doc, 'yt-navigate-finish', onResume, false]);
  }
  for (const [target, name, listener, capture] of subscriptions) {
    target.addEventListener(name, listener, capture);
  }

  // Observers cover layout and DOM changes between samples; the interval is the safety net.
  let scheduled = false;
  const schedule = () => {
    if (scheduled || stopped) {
      return;
    }
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      tick();
    });
  };
  const observed = new Set<HTMLVideoElement>();
  const intersections = new env.IntersectionObserver(schedule, { threshold: [0, 0.5, 1] });

  function observeVideo(video: HTMLVideoElement): boolean {
    if (observed.has(video)) {
      return false;
    }
    observed.add(video);
    intersections.observe(video);
    return true;
  }

  function syncVideos(records?: MutationRecord[]): void {
    let changed = false;
    for (const video of observed) {
      if (!video.isConnected) {
        intersections.unobserve(video);
        observed.delete(video);
        changed = true;
      }
    }
    if (!records) {
      for (const video of doc.querySelectorAll('video')) {
        changed = observeVideo(video) || changed;
      }
    } else {
      for (const record of records) {
        if (record.type === 'attributes' && env.isVideo(record.target)) {
          changed = true;
        }
        if (record.type !== 'childList') {
          continue;
        }
        for (const node of record.addedNodes) {
          if (env.isVideo(node)) {
            changed = observeVideo(node) || changed;
          }
          if ('querySelectorAll' in node) {
            for (const video of (node as Element).querySelectorAll('video')) {
              changed = observeVideo(video) || changed;
            }
          }
        }
      }
    }
    if (changed) {
      schedule();
    }
  }

  const mutations = new env.MutationObserver((records) => syncVideos(records));
  const interval = env.setInterval(tick, SAMPLE_MS);
  tick();

  return function stop(): void {
    if (stopped) {
      return;
    }
    finishVisit('interrupted');
    stopped = true;
    cancelTransition();
    env.clearInterval(interval);
    setObserving(false);
    mirror.destroy();
    for (const [target, name, listener, capture] of subscriptions) {
      target.removeEventListener(name, listener, capture);
    }
  };
}
