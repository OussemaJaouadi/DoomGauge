// Opt-in in-the-moment Reel Mirror mounted in a closed Shadow DOM on dedicated reel routes.
// Modes: off (default), doorway (seam-only pulse), counter (quiet corner), edge (3px breath bar).
// Real 3s non-blocking airlock with Safe Exit Ramp (never dumps you on the platform home feed).

import { formatMirrorNow, formatMirrorShort, MIRROR_STYLE } from './mirrorStyles';
import { DEEP_PULL_MS, DEFAULT_MIRROR_CONFIG, isPastWindDown, type ExitMode, type MirrorConfig } from '../shared/mirror';
import { QUICK_SKIP_MS } from '../shared/visit';

export interface MirrorSittingState {
  onReel: boolean;
  activeMs: number;
  reels: number;
  fastSkips: number;
  fastSkipStreak: number;
  hops: number;
  muted: boolean;
  reboundMs?: number;
  nowMs: number;
  sittingId: number;
}

export interface ReelMirror {
  setConfig(config: MirrorConfig): void;
  update(state: MirrorSittingState): void;
  destroy(): void;
}

const AIRLOCK_REARM_MS = 20 * 60_000;
const WIND_DOWN_GRACE_MS = 3 * 60_000;
const AIRLOCK_BEAT_MS = 3_000;
const DOORWAY_SHOW_MS = 2_800;
const BLUR_STREAK = 5;

export function createReelMirror(doc: Document, win: Window, onLeave: (exitMode: ExitMode) => void): ReelMirror {
  let config: MirrorConfig = { ...DEFAULT_MIRROR_CONFIG };
  let host: HTMLElement | undefined;
  let shadow: ShadowRoot | undefined;
  let pillEl: HTMLButtonElement | undefined;
  let pulseEl: HTMLDivElement | undefined;
  let edgeEl: HTMLDivElement | undefined;
  let airlockEl: HTMLDivElement | undefined;
  let keepBtn: HTMLButtonElement | undefined;
  let bigEl: HTMLParagraphElement | undefined;
  let clockEl: HTMLSpanElement | undefined;
  let subEl: HTMLParagraphElement | undefined;
  let hiddenPillSitting = -1;
  let lastSitting = -1;
  let lastHops = 0;
  let lastStreakBand = 0;
  let reboundPulsedSitting = -1;
  let pulseUntil = 0;
  let pulseText = '';
  let airlockOpenedAt = 0;
  let airlockVisible = false;
  let nextAirlockMs = Infinity;
  let windDownDismissedSitting = -1;
  let lastActiveMs = 0;

  const active = () => config.mode !== 'off' || config.airlockMinutes > 0 || config.airlockAtWindDown;

  function ensureMounted(): boolean {
    if (host && host.isConnected !== false) return true;
    if (host) unmount();
    const root = doc.documentElement;
    if (!root || typeof root.attachShadow !== 'function' || typeof doc.createElement !== 'function') return false;
    host = doc.createElement('div');
    shadow = host.attachShadow({ mode: 'closed' });
    const style = doc.createElement('style');
    style.textContent = MIRROR_STYLE;
    shadow.appendChild(style);
    root.appendChild(host);
    return true;
  }

  function dismissAirlock(activeMs: number): void {
    airlockVisible = false;
    airlockEl?.remove(); airlockEl = undefined; keepBtn = undefined; bigEl = undefined; clockEl = undefined; subEl = undefined;
    nextAirlockMs = activeMs + AIRLOCK_REARM_MS;
    windDownDismissedSitting = lastSitting;
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.isTrusted === false) return;
    if (event.key === 'Escape' && airlockVisible) dismissAirlock(lastActiveMs);
  };
  win.addEventListener('keydown', onKeyDown);

  function unmount(): void {
    pillEl?.remove(); pillEl = undefined;
    pulseEl?.remove(); pulseEl = undefined;
    edgeEl?.remove(); edgeEl = undefined;
    airlockEl?.remove(); airlockEl = undefined; keepBtn = undefined; bigEl = undefined; clockEl = undefined; subEl = undefined;
    airlockVisible = false;
    host?.remove(); host = undefined; shadow = undefined;
  }

  function renderCounter(state: MirrorSittingState, late: boolean): void {
    if (config.mode !== 'counter' || !state.onReel || state.activeMs <= 0 || hiddenPillSitting === state.sittingId) {
      pillEl?.remove(); pillEl = undefined; return;
    }
    if (!ensureMounted() || !shadow) return;
    if (!pillEl) {
      pillEl = doc.createElement('button');
      pillEl.type = 'button';
      pillEl.title = 'Click to hide counter for this sitting';
      pillEl.addEventListener('click', (e) => { e?.stopPropagation?.(); hiddenPillSitting = lastSitting; pillEl?.remove(); pillEl = undefined; });
      shadow.appendChild(pillEl);
    }
    pillEl.className = late ? 'dg-pill late' : state.activeMs >= DEEP_PULL_MS ? 'dg-pill pull' : 'dg-pill';
    pillEl.textContent = '';
    const t = doc.createElement('span'); t.textContent = formatMirrorShort(state.activeMs);
    const m = doc.createElement('span'); m.className = 'dg-muted';
    const parts = [`${state.reels} ${state.reels === 1 ? 'reel' : 'reels'}`, `${state.fastSkips} <3s`];
    if (state.hops > 0) parts.push(`+${state.hops} hop`);
    m.textContent = parts.join(' · ');
    pillEl.append(t, m);
  }

  function renderDoorway(state: MirrorSittingState, late: boolean): void {
    if (config.mode !== 'doorway' || !state.onReel) { pulseEl?.remove(); pulseEl = undefined; return; }
    const streakBand = Math.floor(state.fastSkipStreak / BLUR_STREAK);
    let reason: string | undefined;
    if (state.hops > lastHops) reason = `${state.hops + 1} apps this sitting`;
    else if (streakBand > lastStreakBand && state.fastSkipStreak >= BLUR_STREAK) reason = `${state.fastSkipStreak} fast skips`;
    else if (state.reboundMs !== undefined && reboundPulsedSitting !== state.sittingId && state.activeMs >= QUICK_SKIP_MS) {
      reboundPulsedSitting = state.sittingId;
      reason = `back ${formatMirrorShort(state.reboundMs)} after closing`;
    }
    lastHops = state.hops;
    lastStreakBand = streakBand;
    if (reason) {
      const tokens = [formatMirrorShort(state.activeMs), formatMirrorNow(state.nowMs), reason];
      if (state.muted) tokens.push('muted');
      pulseText = tokens.join(' · ');
      pulseUntil = state.nowMs + DOORWAY_SHOW_MS;
    }
    if (state.nowMs >= pulseUntil || !pulseText) { pulseEl?.remove(); pulseEl = undefined; return; }
    if (!ensureMounted() || !shadow) return;
    if (!pulseEl) { pulseEl = doc.createElement('div'); pulseEl.setAttribute('role', 'status'); shadow.appendChild(pulseEl); }
    pulseEl.className = late ? 'dg-pulse late' : 'dg-pulse';
    pulseEl.textContent = pulseText;
  }

  function renderEdge(state: MirrorSittingState, late: boolean): void {
    if (config.mode !== 'edge' || !state.onReel || state.activeMs < 60_000) { edgeEl?.remove(); edgeEl = undefined; return; }
    if (!ensureMounted() || !shadow) return;
    if (!edgeEl) { edgeEl = doc.createElement('div'); shadow.appendChild(edgeEl); }
    const pct = Math.min(100, Math.round((state.activeMs / (20 * 60_000)) * 100));
    const soft = state.muted || state.fastSkipStreak >= BLUR_STREAK;
    edgeEl.className = late ? 'dg-edge late' : state.activeMs >= DEEP_PULL_MS ? 'dg-edge pull' : soft ? 'dg-edge soft' : 'dg-edge';
    edgeEl.style.height = `${pct}vh`;
  }

  function renderAirlock(state: MirrorSittingState, late: boolean): void {
    const timeHit = config.airlockMinutes > 0 && state.activeMs >= nextAirlockMs;
    const lateHit = config.airlockAtWindDown && late && state.activeMs >= WIND_DOWN_GRACE_MS && windDownDismissedSitting !== state.sittingId;
    if (!airlockVisible && state.onReel && (timeHit || lateHit)) { airlockVisible = true; airlockOpenedAt = state.nowMs; }
    if (!airlockVisible || !state.onReel) { airlockEl?.remove(); airlockEl = undefined; keepBtn = undefined; bigEl = undefined; clockEl = undefined; subEl = undefined; return; }
    if (!ensureMounted() || !shadow) return;
    if (!airlockEl) {
      airlockEl = doc.createElement('div'); airlockEl.setAttribute('role', 'status');
      const top = doc.createElement('div'); top.className = 'dg-top';
      bigEl = doc.createElement('p'); bigEl.className = 'dg-big';
      clockEl = doc.createElement('span'); clockEl.className = 'dg-clock';
      const x = doc.createElement('button'); x.type = 'button'; x.className = 'dg-x'; x.textContent = '×'; x.title = 'Dismiss (Esc)'; x.setAttribute('aria-label', 'Dismiss airlock');
      x.addEventListener('click', (e) => { e?.stopPropagation?.(); dismissAirlock(lastActiveMs); });
      top.append(bigEl, clockEl, x);
      subEl = doc.createElement('p'); subEl.className = 'dg-sub';
      const actions = doc.createElement('div'); actions.className = 'dg-actions';
      const leave = doc.createElement('button'); leave.type = 'button'; leave.className = 'dg-btn primary'; leave.textContent = 'Step out';
      leave.addEventListener('click', (e) => { e?.stopPropagation?.(); dismissAirlock(lastActiveMs); onLeave(config.exitMode); });
      keepBtn = doc.createElement('button'); keepBtn.type = 'button'; keepBtn.className = 'dg-btn secondary';
      keepBtn.addEventListener('click', (e) => { e?.stopPropagation?.(); dismissAirlock(lastActiveMs); });
      actions.append(leave, keepBtn);
      airlockEl.append(top, subEl, actions);
      shadow.appendChild(airlockEl);
    }
    airlockEl.className = late ? 'dg-airlock late' : 'dg-airlock';
    const remSec = Math.max(0, Math.ceil((AIRLOCK_BEAT_MS - (state.nowMs - airlockOpenedAt)) / 1000));
    if (keepBtn) { keepBtn.disabled = remSec > 0; keepBtn.textContent = remSec > 0 ? `Keep watching (${remSec}s)` : 'Keep watching'; }
    if (bigEl) bigEl.textContent = formatMirrorShort(state.activeMs);
    if (clockEl) clockEl.textContent = `${formatMirrorNow(state.nowMs)} now`;
    if (subEl) {
      const hops = state.hops > 0 ? ` · ${state.hops + 1} apps` : '';
      subEl.textContent = late
        ? `${state.reels} reels (${state.fastSkips} skipped <3s${hops}), past wind-down.`
        : `${state.reels} reels (${state.fastSkips} skipped <3s${hops}).`;
    }
  }

  return {
    setConfig(next) {
      const airlockChanged = next.airlockMinutes !== config.airlockMinutes;
      config = next;
      if (airlockChanged) {
        nextAirlockMs = config.airlockMinutes > 0 ? config.airlockMinutes * 60_000 : Infinity;
      }
      if (!active()) unmount();
    },
    update(state) {
      lastActiveMs = state.activeMs;
      if (state.sittingId !== lastSitting) {
        lastSitting = state.sittingId; lastHops = state.hops; lastStreakBand = 0; pulseUntil = 0;
        airlockVisible = false;
        nextAirlockMs = config.airlockMinutes > 0 ? config.airlockMinutes * 60_000 : Infinity;
      }
      if (!state.onReel || !active()) { unmount(); return; }
      const late = isPastWindDown(state.nowMs, config.windDownMinutes);
      renderCounter(state, late);
      renderDoorway(state, late);
      renderEdge(state, late);
      renderAirlock(state, late);
    },
    destroy() { win.removeEventListener('keydown', onKeyDown); unmount(); },
  };
}
