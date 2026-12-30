// A small fake browser for collector tests: elements with geometry, a document with
// listeners and hit-testing, deterministic clocks and timers, and a scripted background.

import type { CollectorEnvironment } from './collector';
import type { Request, Response } from '../shared/messages';

type Listener = (event: { type: string; target: unknown }) => void;

export class FakeElement {
  parentElement: FakeElement | null = null;
  children: FakeElement[] = [];
  attributes = new Map<string, string>();
  left = 0;
  top = 0;
  width = 100;
  height = 100;
  isConnected = true;

  constructor(readonly tagName: string) {}

  append(child: FakeElement): this {
    child.parentElement = this;
    this.children.push(child);
    return this;
  }

  remove(): void {
    this.isConnected = false;
    if (this.parentElement) {
      this.parentElement.children = this.parentElement.children.filter((child) => child !== this);
    }
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  contains(element: FakeElement | null): boolean {
    return element === this || this.children.some((child) => child.contains(element));
  }

  matches(selector: string): boolean {
    const tags = selector.split(',').map((part) => part.trim().toUpperCase());
    return tags.includes(this.tagName) || (selector.includes('[role="main"]') && this.getAttribute('role') === 'main');
  }

  closest(selector: string): FakeElement | null {
    const wantsDialog = selector.includes('dialog');
    const wantsRenderer = selector.includes('ytd-reel-video-renderer');
    const wantsXg = selector.includes('xgwrapper');
    const wantsItem = selector.includes('article') || selector.includes('recommend-list-item-container');
    const isMatch = (wantsDialog && (this.tagName === 'DIALOG' || this.getAttribute('role') === 'dialog'))
      || (wantsRenderer && this.tagName === 'YTD-REEL-VIDEO-RENDERER')
      || (wantsXg && (this.getAttribute('id') ?? '').includes('xgwrapper'))
      || (wantsItem && (this.tagName === 'ARTICLE' || (this.getAttribute('data-e2e') ?? '').includes('list-item-container') || this.getAttribute('data-e2e') === 'feed-video'));
    if (isMatch) {
      return this;
    }
    return this.parentElement?.closest(selector) ?? null;
  }

  descendants(): FakeElement[] {
    return this.children.flatMap((child) => [child, ...child.descendants()]);
  }

  querySelectorAll(selector: string): FakeElement[] {
    if (selector === 'video') {
      return this.descendants().filter((element) => element.tagName === 'VIDEO');
    }
    if (selector === 'ytd-reel-video-renderer[video-id]') {
      return this.descendants().filter((element) => element.tagName === 'YTD-REEL-VIDEO-RENDERER' && element.attributes.has('video-id'));
    }
    if (selector === 'a[href*="/video/"]') {
      return this.descendants().filter((element) => element.tagName === 'A' && (element.getAttribute('href') ?? '').includes('/video/'));
    }
    return [];
  }

  getBoundingClientRect() {
    return {
      left: this.left,
      right: this.left + this.width,
      top: this.top,
      bottom: this.top + this.height,
      width: this.width,
      height: this.height,
    };
  }
}

export class FakeVideo extends FakeElement {
  paused = false;
  ended = false;
  seeking = false;
  readyState = 4;
  duration = 30;
  currentTime = 0;
  /** Simulates playback whose media clock has stopped advancing. */
  frozen = false;
  muted = false;
  volume = 1;
  playbackRate = 1;
  currentSrc = '';

  constructor() {
    super('VIDEO');
  }
}

export class FakeDocument {
  readonly body = new FakeElement('BODY');
  readonly documentElement = new FakeElement('HTML').append(this.body);
  visibilityState: 'visible' | 'hidden' = 'visible';
  focused = true;
  hit: FakeElement | null = null;
  location = { href: 'https://www.youtube.com/' };
  referrer = '';
  private listeners = new Map<string, Set<Listener>>();

  hasFocus(): boolean {
    return this.focused;
  }

  querySelectorAll(selector: string): FakeElement[] {
    return this.documentElement.querySelectorAll(selector);
  }

  elementFromPoint(): FakeElement | null {
    return this.hit;
  }

  addEventListener(type: string, listener: Listener): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }

  fire(type: string, target: unknown = this): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener({ type, target });
    }
  }

  listenerCount(): number {
    let count = 0;
    for (const set of this.listeners.values()) {
      count += set.size;
    }
    return count;
  }
}

export class FakeWindow {
  private listeners = new Map<string, Set<Listener>>();

  addEventListener(type: string, listener: Listener): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }

  fire(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener({ type, target: this });
    }
  }
}

class NoopObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

interface Timer {
  id: number;
  at: number;
  callback: () => void;
  every?: number;
}

export interface Sent {
  message: Request;
  at: number;
}

export interface Harness {
  env: CollectorEnvironment;
  document: FakeDocument;
  window: FakeWindow;
  sent: Sent[];
  /** Emit a live `mirror:changed` push from background to the collector. */
  pushMirror: (config: import('../shared/mirror').MirrorConfig) => void;
  /** Script the background reply. Defaults to acknowledging everything as focused. */
  reply: (message: Request) => Response | Promise<Response>;
  /** Moves the clocks forward, firing timers in order and advancing playing videos. */
  advance(ms: number): Promise<void>;
  /** Lets pending promises settle without moving the clock. */
  settle(): Promise<void>;
  now(): number;
}

export const START_WALL = new Date(2026, 9, 18, 14, 0, 0).getTime();

export function createHarness(): Harness {
  let mono = 1000.333;
  let wall = START_WALL;
  let nextId = 1;
  const timers: Timer[] = [];
  const document = new FakeDocument();
  const window = new FakeWindow();
  const sent: Sent[] = [];
  const mirrorListeners = new Set<(config: import('../shared/mirror').MirrorConfig) => void>();

  const harness: Harness = {
    env: undefined as unknown as CollectorEnvironment,
    document,
    window,
    sent,
    pushMirror: (config) => { for (const fn of mirrorListeners) fn(config); },
    reply: (message) => {
      if (message.type === 'visit:save') {
        return { ok: true, focused: true, revision: message.visit.revision };
      }
      return { ok: true, focused: true };
    },
    async advance(ms) {
      const target = mono + ms;
      for (;;) {
        const due = timers.filter((timer) => timer.at <= target).sort((a, b) => a.at - b.at)[0];
        if (!due) {
          break;
        }
        step(due.at - mono);
        if (due.every === undefined) {
          timers.splice(timers.indexOf(due), 1);
        } else {
          due.at += due.every;
        }
        due.callback();
        await harness.settle();
      }
      step(target - mono);
      await harness.settle();
    },
    async settle() {
      for (let round = 0; round < 10; round++) {
        await Promise.resolve();
      }
    },
    now: () => wall,
  };

  function step(ms: number): void {
    if (ms <= 0) {
      return;
    }
    // Sub-millisecond drift between the clocks, like performance.now() against Date.now().
    const jitter = ((nextId * 7919) % 97) / 100 - 0.48;
    mono += ms + jitter;
    wall += ms;
    for (const video of document.querySelectorAll('video') as FakeVideo[]) {
      if (!video.paused && !video.ended && !video.frozen) {
        video.currentTime += ms / 1000;
      }
    }
  }

  harness.env = {
    document: document as unknown as Document,
    window: window as unknown as Window,
    viewport: () => ({ width: 400, height: 800 }),
    send: async (message) => {
      sent.push({ message: structuredClone(message), at: wall });
      return harness.reply(message);
    },
    mono: () => mono,
    wall: () => wall,
    setTimeout: (callback, ms) => {
      const timer: Timer = { id: nextId++, at: mono + ms, callback };
      timers.push(timer);
      return timer.id;
    },
    clearTimeout: (handle) => {
      const index = timers.findIndex((timer) => timer.id === handle);
      if (index >= 0) {
        timers.splice(index, 1);
      }
    },
    setInterval: (callback, ms) => {
      const timer: Timer = { id: nextId++, at: mono + ms, callback, every: ms };
      timers.push(timer);
      return timer.id;
    },
    clearInterval: (handle) => {
      const index = timers.findIndex((timer) => timer.id === handle);
      if (index >= 0) {
        timers.splice(index, 1);
      }
    },
    MutationObserver: NoopObserver as unknown as typeof MutationObserver,
    IntersectionObserver: NoopObserver as unknown as typeof IntersectionObserver,
    isVideo: (node): node is HTMLVideoElement => node instanceof FakeVideo,
    onMirrorChanged: (listener) => {
      mirrorListeners.add(listener);
      return () => { mirrorListeners.delete(listener); };
    },
  };
  return harness;
}

/** Mounts a single visible player with controls under the hit point. */
export function mountPlayer(document: FakeDocument): { player: FakeElement; video: FakeVideo; controls: FakeElement } {
  const player = new FakeElement('DIV');
  const video = new FakeVideo();
  const controls = new FakeElement('DIV');
  player.append(video).append(controls);
  document.body.append(player);
  document.hit = controls;
  return { player, video, controls };
}

export function savedVisits(sent: Sent[]) {
  return sent.flatMap((entry) => (entry.message.type === 'visit:save' ? [entry.message.visit] : []));
}
