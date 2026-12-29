// Opt-in quiet monochrome toolbar cue (off by default).
// Never flashes, never shows red guilt counters: only a subtle tooltip and quiet dot while watching.

import type { OpenDatabase } from './database';
import { readMirrorConfig } from './mirrorConfig';
import { readRollups } from './readActivity';
import { localDateKey } from '../shared/time';

function formatShort(ms: number): string {
  const mins = Math.floor(Math.max(0, ms) / 60_000);
  if (mins === 0) return '0m';
  const hrs = Math.floor(mins / 60);
  return hrs === 0 ? `${mins}m` : `${hrs}h ${String(mins % 60).padStart(2, '0')}m`;
}

let cachedToolbarCue: boolean | undefined;

export function setToolbarCueEnabled(enabled: boolean): void {
  cachedToolbarCue = enabled;
}

export async function refreshToolbarCue(
  open: OpenDatabase,
  activeOnReel: boolean,
  now = Date.now(),
): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.action) {
    return;
  }
  if (cachedToolbarCue === undefined) {
    cachedToolbarCue = (await readMirrorConfig(open)).toolbarCue;
  }
  if (!cachedToolbarCue) {
    await Promise.all([
      chrome.action.setBadgeText({ text: '' }).catch(() => undefined),
      chrome.action.setTitle({ title: 'DoomGauge' }).catch(() => undefined),
    ]);
    return;
  }
  const today = localDateKey(now);
  const rows = await readRollups(open, today, today);
  const totalMs = rows.reduce((sum, row) => sum + row.activeMs, 0);
  const title = totalMs > 0 ? `DoomGauge · ${formatShort(totalMs)} today` : 'DoomGauge · 0m today';
  await Promise.all([
    chrome.action.setTitle({ title }).catch(() => undefined),
    chrome.action.setBadgeBackgroundColor({ color: '#3d4450' }).catch(() => undefined),
    chrome.action.setBadgeText({ text: activeOnReel ? '•' : '' }).catch(() => undefined),
  ]);
}
