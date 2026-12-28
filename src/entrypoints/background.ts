import { defineBackground } from 'wxt/utils/define-background';

import { createDatabase } from '../background/database';
import { createMessageHandler } from '../background/handleMessage';
import { recoverTab, sweepStaleOpenVisits } from '../background/maintenance';
import { createChangeBroadcaster } from '../background/readActivity';
import { createUptime } from '../background/uptime';
import { failure } from '../shared/messages';

const SWEEP_ALARM = 'sweep-stale-visits';

/** True when `tabId` is the active tab of the window the user is currently working in. */
async function isFocusedTab(tabId: number): Promise<boolean> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab || tab.id !== tabId || tab.windowId === undefined) {
    return false;
  }
  const window = await chrome.windows.get(tab.windowId);
  return window.focused === true;
}

function run(label: string, work: () => Promise<unknown>): void {
  work().catch((cause: unknown) => {
    console.error(`[DoomGauge] ${label} failed`, cause);
  });
}

export default defineBackground(() => {
  const database = createDatabase();
  const broadcaster = createChangeBroadcaster((message) => {
    // No open extension page is the normal case and rejects; nothing to do about it.
    chrome.runtime.sendMessage(message).catch(() => undefined);
  });
  const uptime = createUptime(database.open);
  const handler = createMessageHandler({
    open: database.open,
    extensionId: chrome.runtime.id,
    extensionOrigin: chrome.runtime.getURL(''),
    isFocusedTab,
    onChanged: broadcaster.notify,
    uptime,
  });

  // Listeners first, so a restarted worker never misses a message while it tidies up.
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    const pending = handler.handle(message, sender);
    if (!pending) {
      return false;
    }
    pending.then(reply, (cause: unknown) => {
      console.error('[DoomGauge] unhandled request failure', cause);
      reply(failure('storage-failed'));
    });
    return true;
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    handler.forgetTab(tabId);
    run('tab recovery', () => recoverTab(database.open, tabId, Date.now()).then(broadcaster.notify));
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    uptime.tick();
    if (alarm.name === SWEEP_ALARM) {
      run('sweep', () => sweepStaleOpenVisits(database.open, Date.now()).then(broadcaster.notify));
    }
  });

  run('alarm setup', () => chrome.alarms.create(SWEEP_ALARM, { periodInMinutes: 15 }));
  uptime.tick();
  run('startup sweep', () => sweepStaleOpenVisits(database.open, Date.now()).then(broadcaster.notify));
});
