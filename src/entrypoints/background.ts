import { defineBackground } from 'wxt/utils/define-background';

import { createDatabase } from '../background/database';
import { createMessageHandler } from '../background/handleMessage';
import { markReturnedSameTab } from '../background/importVisits';
import { recoverTab, sweepStaleOpenVisits } from '../background/maintenance';
import { createChangeBroadcaster } from '../background/readActivity';
import { createTabContext } from '../background/tabContext';
import { refreshToolbarCue, setToolbarCueEnabled } from '../background/toolbarCue';
import { createUptime } from '../background/uptime';
import { failure, type MirrorChanged } from '../shared/messages';
import type { ExitMode, MirrorConfig } from '../shared/mirror';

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

const REEL_TAB_URLS = [
  'https://www.youtube.com/*',
  'https://www.instagram.com/*',
  'https://www.facebook.com/*',
  'https://www.tiktok.com/*',
];

function broadcastMirror(config: MirrorConfig): void {
  const message: MirrorChanged = { type: 'mirror:changed', config };
  chrome.runtime.sendMessage(message).catch(() => undefined);
  chrome.tabs.query({ url: REEL_TAB_URLS }).then((tabs) => {
    for (const tab of tabs) {
      if (tab.id !== undefined) {
        chrome.tabs.sendMessage(tab.id, message).catch(() => undefined);
      }
    }
  }, () => undefined);
}

export default defineBackground(() => {
  const database = createDatabase();
  const tabContext = createTabContext();
  const broadcaster = createChangeBroadcaster((message) => {
    chrome.runtime.sendMessage(message).catch(() => undefined);
  });
  const uptime = createUptime(database.open);

  async function onLeaveTab(tabId: number, exitMode: ExitMode): Promise<ExitMode | 'fallback-blank'> {
    if (exitMode === 'close-tab') {
      await chrome.tabs.remove(tabId).catch(() => undefined);
      return 'close-tab';
    }
    if (exitMode === 'previous-tab') {
      const prevId = tabContext.previousNonReelTab();
      if (prevId !== undefined && prevId !== tabId) {
        try {
          await chrome.tabs.update(prevId, { active: true });
          return 'previous-tab';
        } catch {
          // Previous tab was closed; fall back to calm blank page.
        }
      }
      return 'fallback-blank';
    }
    return 'blank';
  }

  const handler = createMessageHandler({
    open: database.open,
    extensionId: chrome.runtime.id,
    extensionOrigin: chrome.runtime.getURL(''),
    isFocusedTab,
    onChanged: (dates) => {
      broadcaster.notify(dates);
      run('toolbar cue', () => refreshToolbarCue(database.open, true));
    },
    onMirrorChanged: (config) => {
      setToolbarCueEnabled(config.toolbarCue);
      broadcastMirror(config);
      run('toolbar cue', () => refreshToolbarCue(database.open, false));
    },
    onLeaveTab,
    tabContext,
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

  chrome.tabs.onActivated.addListener(({ tabId }) => {
    const returnedVisitId = tabContext.onTabActivated(tabId, Date.now());
    if (returnedVisitId) {
      run('mark return', () => markReturnedSameTab(database.open, returnedVisitId).then(broadcaster.notify));
    }
    run('toolbar cue', () => refreshToolbarCue(database.open, false));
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

  if (chrome.commands?.onCommand) {
    chrome.commands.onCommand.addListener((command) => {
      if (command === 'open-app') {
        chrome.tabs.create({ url: chrome.runtime.getURL('app.html') }).catch(() => undefined);
      }
    });
  }

  run('alarm setup', async () => {
    const existing = await chrome.alarms.get(SWEEP_ALARM);
    if (!existing) await chrome.alarms.create(SWEEP_ALARM, { periodInMinutes: 5 });
  });
  uptime.tick();
  run('startup sweep', () => sweepStaleOpenVisits(database.open, Date.now()).then(broadcaster.notify));
  run('startup cue', () => refreshToolbarCue(database.open, false));
});
