// Behavior tests for the closed Shadow DOM Reel Mirror: Doorway seam pulses, real 3s non-blocking
// airlock (+20m re-arm, Esc immediate dismiss, 3m wind-down grace), and Safe Exit Ramp.

import { describe, expect, test } from 'bun:test';

import { DEFAULT_MIRROR_CONFIG, type ExitMode } from '../shared/mirror';
import { createReelMirror, type MirrorSittingState } from './mirror';

class MockNode {
  className = '';
  textContent = '';
  title = '';
  type = '';
  disabled = false;
  style: Record<string, string> = {};
  attrs = new Map<string, string>();
  children: MockNode[] = [];
  parent: MockNode | null = null;
  shadow?: MockNode;
  private listeners = new Map<string, ((e?: unknown) => void)[]>();

  constructor(readonly tag: string) {}
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  attachShadow() { this.shadow = new MockNode('#shadow'); return this.shadow; }
  appendChild(child: MockNode) { child.parent = this; this.children.push(child); return child; }
  append(...nodes: MockNode[]) { for (const n of nodes) this.appendChild(n); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; }
  addEventListener(type: string, fn: (e?: unknown) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  click() { for (const fn of this.listeners.get('click') ?? []) fn(); }
  findAll(pred: (n: MockNode) => boolean): MockNode[] {
    const out: MockNode[] = pred(this) ? [this] : [];
    for (const c of this.children) out.push(...c.findAll(pred));
    if (this.shadow) out.push(...this.shadow.findAll(pred));
    return out;
  }
  querySelector(selector: string): MockNode | null {
    const cls = selector.startsWith('.') ? selector.slice(1) : selector;
    return this.findAll((n) => n.className.split(' ').includes(cls))[0] ?? null;
  }
}

function makeMirrorDom() {
  const root = new MockNode('HTML');
  const winListeners = new Map<string, ((e: { key: string }) => void)[]>();
  const doc = {
    documentElement: root,
    createElement: (tag: string) => new MockNode(tag.toUpperCase()),
  } as unknown as Document;
  const win = {
    location: { href: 'https://www.youtube.com/shorts/abc' },
    addEventListener: (type: string, fn: (e: { key: string }) => void) => {
      const list = winListeners.get(type) ?? [];
      list.push(fn);
      winListeners.set(type, list);
    },
    removeEventListener: (type: string, fn: (e: { key: string }) => void) => {
      winListeners.set(type, (winListeners.get(type) ?? []).filter((f) => f !== fn));
    },
    fireKey: (key: string) => { for (const fn of winListeners.get('keydown') ?? []) fn({ key }); },
  };
  const leaves: ExitMode[] = [];
  const mirror = createReelMirror(doc, win as unknown as Window, (mode) => leaves.push(mode));
  return { root, win, leaves, mirror };
}

const BASE_TIME = new Date(2026, 9, 18, 14, 15, 0).getTime();

function state(overrides: Partial<MirrorSittingState> = {}): MirrorSittingState {
  return {
    onReel: true,
    activeMs: 60_000,
    reels: 4,
    fastSkips: 1,
    fastSkipStreak: 0,
    hops: 0,
    muted: false,
    nowMs: BASE_TIME,
    sittingId: 1,
    ...overrides,
  };
}

describe('ReelMirror', () => {
  test('off mode mounts nothing in the DOM', () => {
    const { root, mirror } = makeMirrorDom();
    mirror.update(state({ activeMs: 30 * 60_000 }));
    expect(root.children).toHaveLength(0);
    mirror.destroy();
  });

  test('doorway mode stays invisible during steady watching, pulses on fast-skip streak/hop/rebound, and auto-hides', () => {
    const { root, mirror } = makeMirrorDom();
    mirror.setConfig({ ...DEFAULT_MIRROR_CONFIG, mode: 'doorway' });

    // Steady watching -> zero DOM noise.
    mirror.update(state({ activeMs: 4 * 60_000, fastSkipStreak: 2 }));
    expect(root.findAll((n) => n.className.includes('dg-pulse'))).toHaveLength(0);

    // 5 fast skips in a row -> pulses with elapsed time, clock, reason, and muted tag.
    mirror.update(state({ activeMs: 4 * 60_000, fastSkipStreak: 5, muted: true, nowMs: BASE_TIME }));
    const pulse = root.findAll((n) => n.className.includes('dg-pulse'))[0]!;
    expect(pulse.textContent).toContain('4m');
    expect(pulse.textContent).toContain('14:15');
    expect(pulse.textContent).toContain('5 fast skips');
    expect(pulse.textContent).toContain('muted');

    // Auto-hides after 2.8s.
    mirror.update(state({ activeMs: 4 * 60_000 + 3000, fastSkipStreak: 5, nowMs: BASE_TIME + 3000 }));
    expect(root.findAll((n) => n.className.includes('dg-pulse'))).toHaveLength(0);

    // Mid-sitting app hop triggers a fresh pulse.
    mirror.update(state({ activeMs: 5 * 60_000, hops: 1, nowMs: BASE_TIME + 5000 }));
    expect(root.findAll((n) => n.className.includes('dg-pulse'))[0]!.textContent).toContain('2 apps this sitting');
    mirror.destroy();
  });

  test('3s airlock disables Keep watching for 3s, allows Esc immediately, re-arms at +20m, and uses Safe Exit', () => {
    const { root, win, leaves, mirror } = makeMirrorDom();
    mirror.setConfig({ ...DEFAULT_MIRROR_CONFIG, airlockMinutes: 15, exitMode: 'previous-tab' });

    // Below 15m: hidden.
    mirror.update(state({ activeMs: 14 * 60_000 }));
    expect(root.findAll((n) => n.className.includes('dg-airlock'))).toHaveLength(0);

    // Hits 15m: opens with 3s beat on Keep watching.
    mirror.update(state({ activeMs: 15 * 60_000, nowMs: BASE_TIME }));
    const keep = () => root.findAll((n) => n.tag === 'BUTTON' && n.className.includes('secondary'))[0]!;
    expect(keep().disabled).toBe(true);
    expect(keep().textContent).toBe('Keep watching (3s)');

    // After 3s: unlocks.
    mirror.update(state({ activeMs: 15 * 60_000 + 3_000, nowMs: BASE_TIME + 3_000 }));
    expect(keep().disabled).toBe(false);
    expect(keep().textContent).toBe('Keep watching');

    // Clicking Keep watching dismisses, then re-arms 20m later (35m03s).
    keep().click();
    mirror.update(state({ activeMs: 30 * 60_000, nowMs: BASE_TIME + 15 * 60_000 }));
    expect(root.findAll((n) => n.className.includes('dg-airlock'))).toHaveLength(0);

    mirror.update(state({ activeMs: 35 * 60_000 + 3_000, nowMs: BASE_TIME + 20 * 60_000 + 3_000 }));
    expect(root.findAll((n) => n.className.includes('dg-airlock'))).toHaveLength(1);

    // Esc dismisses immediately even during the 3s beat.
    win.fireKey('Escape');
    expect(root.findAll((n) => n.className.includes('dg-airlock'))).toHaveLength(0);

    // New sitting: Step out invokes Safe Exit callback and NEVER mutates location to platform home feed.
    mirror.update(state({ sittingId: 2, activeMs: 15 * 60_000, nowMs: BASE_TIME + 40 * 60_000 }));
    const stepOut = root.findAll((n) => n.tag === 'BUTTON' && n.className.includes('primary'))[0]!;
    stepOut.click();
    expect(leaves).toEqual(['previous-tab']);
    expect(win.location.href).toBe('https://www.youtube.com/shorts/abc');
    mirror.destroy();
  });

  test('wind-down airlock respects 3m grace (no 60s nag)', () => {
    const { root, mirror } = makeMirrorDom();
    const lateMs = new Date(2026, 9, 18, 23, 20, 0).getTime();
    mirror.setConfig({ ...DEFAULT_MIRROR_CONFIG, airlockAtWindDown: true, windDownMinutes: 23 * 60 });

    mirror.update(state({ activeMs: 90_000, nowMs: lateMs }));
    expect(root.findAll((n) => n.className.includes('dg-airlock'))).toHaveLength(0);

    mirror.update(state({ activeMs: 3 * 60_000, nowMs: lateMs + 90_000 }));
    expect(root.findAll((n) => n.className.includes('dg-airlock'))).toHaveLength(1);
    mirror.destroy();
  });
});
