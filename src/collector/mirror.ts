// Opt-in in-the-moment Reel Mirror mounted in a closed Shadow DOM on dedicated reel routes.
// Off by default. Never blocks playback, never moralizes, never touches page styles.

import { DEFAULT_MIRROR_CONFIG, type MirrorConfig } from '../shared/mirror';
import { platformOrigin } from '../shared/platforms';
import type { Platform } from '../shared/visit';

export interface MirrorSittingState {
  onReel: boolean;
  activeMs: number;
  reels: number;
  skipped: number;
  nowMs: number;
  sittingId: number;
}

export interface ReelMirror {
  setConfig(config: MirrorConfig): void;
  update(state: MirrorSittingState): void;
  destroy(): void;
}

const DEEP_PULL_MS = 15 * 60_000;
const EARLY_MORNING_MIN = 5 * 60;

function isPastWindDown(nowMs: number, windDownMinutes: number): boolean {
  const date = new Date(nowMs);
  const mins = date.getHours() * 60 + date.getMinutes();
  return mins >= windDownMinutes || mins < EARLY_MORNING_MIN;
}

function formatShort(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  if (mins === 0) {
    return `${totalSec}s`;
  }
  const hrs = Math.floor(mins / 60);
  if (hrs === 0) {
    return `${mins}m`;
  }
  return `${hrs}h ${String(mins % 60).padStart(2, '0')}m`;
}

const STYLE = `:host{all:initial}
.dg-pill{position:fixed;right:20px;bottom:20px;z-index:2147483646;display:inline-flex;align-items:center;gap:10px;padding:8px 12px;border:1px solid rgba(241,243,245,.18);border-left:3px solid #E2E8F0;background:rgba(11,12,14,.9);color:#F1F3F5;font:500 12px/1.2 ui-monospace,'Spline Sans Mono',Menlo,monospace;font-variant-numeric:tabular-nums;cursor:pointer;backdrop-filter:blur(8px);transition:opacity 150ms ease}
.dg-pill.pull{border-left-color:#4C8BF5}.dg-pill.late{border-left-color:#E05A5A}.dg-pill:hover{opacity:.95}.dg-muted{color:#8A929E;font-weight:400}
.dg-airlock{position:fixed;right:20px;bottom:64px;z-index:2147483647;width:300px;padding:18px 20px;border:1px solid rgba(241,243,245,.22);border-top:2px solid #4C8BF5;background:rgba(11,12,14,.96);color:#F1F3F5;font-family:system-ui,-apple-system,sans-serif;backdrop-filter:blur(12px)}
.dg-airlock.late{border-top-color:#E05A5A}
.dg-big{font:600 28px/1 ui-monospace,'Spline Sans Mono',Menlo,monospace;font-variant-numeric:tabular-nums;margin:0 0 6px}
.dg-sub{font-size:13px;color:#8A929E;margin:0 0 14px;line-height:1.4}.dg-actions{display:flex;gap:16px}
.dg-btn{background:none;border:0;border-bottom:1px solid transparent;padding:4px 0;color:#F1F3F5;font:500 12px/1.2 ui-monospace,Menlo,monospace;cursor:pointer}
.dg-btn.primary{border-bottom-color:#F1F3F5}.dg-btn.secondary{color:#8A929E}.dg-btn:hover{color:#FFF}
@media(prefers-reduced-motion:reduce){.dg-pill{transition:none}}`;

export function createReelMirror(platform: Platform, doc: Document, win: Window): ReelMirror {
  let config: MirrorConfig = { ...DEFAULT_MIRROR_CONFIG };
  let host: HTMLElement | undefined;
  let shadow: ShadowRoot | undefined;
  let pillEl: HTMLButtonElement | undefined;
  let airlockEl: HTMLDivElement | undefined;
  let hiddenPillSitting = -1;
  let dismissedAirlockSitting = -1;
  let airlockShownSitting = -1;
  let lastSitting = -1;

  function ensureMounted(): boolean {
    if (host) {
      return true;
    }
    const root = doc.documentElement;
    if (!root || typeof root.attachShadow !== 'function' || typeof doc.createElement !== 'function') {
      return false;
    }
    host = doc.createElement('div');
    host.setAttribute('data-doomgauge-mirror', '');
    shadow = host.attachShadow({ mode: 'closed' });
    const style = doc.createElement('style');
    style.textContent = STYLE;
    shadow.appendChild(style);
    root.appendChild(host);
    return true;
  }

  function unmount(): void {
    pillEl?.remove();
    pillEl = undefined;
    airlockEl?.remove();
    airlockEl = undefined;
    host?.remove();
    host = undefined;
    shadow = undefined;
  }

  function renderPill(state: MirrorSittingState, late: boolean): void {
    if (!config.pill || !state.onReel || state.activeMs <= 0 || hiddenPillSitting === state.sittingId) {
      pillEl?.remove();
      pillEl = undefined;
      return;
    }
    if (!ensureMounted() || !shadow) {
      return;
    }
    if (!pillEl) {
      pillEl = doc.createElement('button');
      pillEl.type = 'button';
      pillEl.title = 'Click to hide counter for this sitting';
      pillEl.addEventListener('click', () => {
        hiddenPillSitting = lastSitting;
        pillEl?.remove();
        pillEl = undefined;
      });
      shadow.appendChild(pillEl);
    }
    const cls = late ? 'dg-pill late' : state.activeMs >= DEEP_PULL_MS ? 'dg-pill pull' : 'dg-pill';
    pillEl.className = cls;
    pillEl.textContent = '';
    const time = doc.createElement('span');
    time.textContent = formatShort(state.activeMs);
    const meta = doc.createElement('span');
    meta.className = 'dg-muted';
    meta.textContent = `${state.reels} ${state.reels === 1 ? 'reel' : 'reels'}  ${state.skipped} <10s`;
    pillEl.append(time, meta);
  }

  function renderAirlock(state: MirrorSittingState, late: boolean): void {
    const timeHit = config.airlockMinutes > 0 && state.activeMs >= config.airlockMinutes * 60_000;
    const lateHit = config.airlockAtWindDown && late && state.activeMs >= 60_000;
    const shouldShow = state.onReel && dismissedAirlockSitting !== state.sittingId && (airlockShownSitting === state.sittingId || timeHit || lateHit);
    if (!shouldShow) {
      airlockEl?.remove();
      airlockEl = undefined;
      return;
    }
    if (!ensureMounted() || !shadow) {
      return;
    }
    airlockShownSitting = state.sittingId;
    if (!airlockEl) {
      airlockEl = doc.createElement('div');
      airlockEl.setAttribute('role', 'status');
      const big = doc.createElement('p');
      big.className = 'dg-big';
      const sub = doc.createElement('p');
      sub.className = 'dg-sub';
      const actions = doc.createElement('div');
      actions.className = 'dg-actions';
      const keep = doc.createElement('button');
      keep.type = 'button';
      keep.className = 'dg-btn primary';
      keep.textContent = 'Keep watching';
      keep.addEventListener('click', () => {
        dismissedAirlockSitting = lastSitting;
        airlockEl?.remove();
        airlockEl = undefined;
      });
      const leave = doc.createElement('button');
      leave.type = 'button';
      leave.className = 'dg-btn secondary';
      leave.textContent = 'Leave reels';
      leave.addEventListener('click', () => {
        win.location.href = `${platformOrigin(platform)}/`;
      });
      actions.append(keep, leave);
      airlockEl.append(big, sub, actions);
      shadow.appendChild(airlockEl);
    }
    airlockEl.className = late ? 'dg-airlock late' : 'dg-airlock';
    const big = airlockEl.querySelector('.dg-big');
    const sub = airlockEl.querySelector('.dg-sub');
    if (big) {
      big.textContent = formatShort(state.activeMs);
    }
    if (sub) {
      sub.textContent = late
        ? `${state.reels} reels (${state.skipped} skipped under 10s), past wind-down.`
        : `${state.reels} reels touched (${state.skipped} skipped under 10s).`;
    }
  }

  return {
    setConfig(next) {
      config = next;
      if (!config.pill && config.airlockMinutes === 0 && !config.airlockAtWindDown) {
        unmount();
      }
    },
    update(state) {
      lastSitting = state.sittingId;
      if (!state.onReel || (!config.pill && config.airlockMinutes === 0 && !config.airlockAtWindDown)) {
        unmount();
        return;
      }
      const late = isPastWindDown(state.nowMs, config.windDownMinutes);
      renderPill(state, late);
      renderAirlock(state, late);
    },
    destroy() {
      unmount();
    },
  };
}
