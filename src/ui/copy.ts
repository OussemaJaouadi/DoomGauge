// Every user-visible string. Facts, plain verbs, no judgement.

import type { Platform } from '../shared/visit';
import type { VisitClass } from './analysis/classify';
import type { RangeKind } from './summarize';

export const copy = {
  appName: 'DoomGauge',
  today: 'Today',
  historyTitle: 'DoomGauge history',
  reviewTitle: 'DoomGauge review',
  pages: { history: 'History', review: 'Review' },
  openApp: 'Open app',
  pageGroup: 'Page',
  platforms: { youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook' } satisfies Record<Platform, string>,
  columns: { platform: 'Platform', reels: 'Reels', active: 'Active' },
  allPlatforms: 'All three',
  now: 'now',
  hourAxis: ['0', '6', '12', '18', '24'],
  ribbonLabel: 'Active time by hour of day, stacked by platform',
  ribbonEmptyLabel: 'No active time recorded',
  openHistory: 'Open history',
  openReview: 'Open review',
  loading: 'Reading records.',
  emptyToday: 'Nothing recorded today.',
  emptyRange: 'Nothing recorded in this range.',
  emptyHint: 'A reel counts when a Short or Reel plays in a focused tab on YouTube, Instagram or Facebook.',
  errorTitle: "Couldn't read local records.",
  errorHint: "The extension's background worker did not answer. Nothing was lost; recording continues in open tabs.",
  retry: 'Retry',
  savingIssues(count: number): string {
    const noun = count === 1 ? 'snapshot' : 'snapshots';
    return `${count} ${noun} couldn't be saved since the browser started. Recorded time may be a little low.`;
  },
  ranges: { day: 'Day', '7d': '7 days', '30d': '30 days', '90d': '90 days' } satisfies Record<RangeKind, string>,
  customRange: 'Custom',
  rangeGroup: 'Range',
  previous: 'Earlier',
  next: 'Later',
  theme: { group: 'Theme', system: 'System', light: 'Light', dark: 'Dark' },
  exportRollups: 'Export range',
  exportVisits: 'Export all visits',
  exportFailed: "Couldn't export visits.",
  footer: 'Recorded locally in this browser. Nothing leaves it.',
  reels(count: number): string {
    return `${count} ${count === 1 ? 'reel' : 'reels'}`;
  },
  rangeSummary(reels: string, duration: string): string {
    return `${reels}, ${duration} in this range`;
  },

  app: {
    title: 'DoomGauge',
    nav: { overview: 'Overview', time: 'Time', runs: 'Sessions', nights: 'Nights', viewing: 'Viewing', records: 'Records', trends: 'Trends', settings: 'Settings' },
    platformsGroup: 'Platforms',
    platformPage(platform: string): string {
      return platform;
    },
    readAt(clock: string): string {
      return `read ${clock}`;
    },
    sessionGap(label: string): string {
      return `session gap ${label}`;
    },
    keys: 'keys',
    keysTitle: 'Keys',
    keysList: [['[', ']', 'earlier, later'], ['1–8', '', 'pages'], ['Ctrl', 'B', 'collapse the sidebar'], ['Esc', '', 'close the drawer'], ['?', '', 'this list']],
    sidebarToggle: 'Toggle sidebar',
    breadcrumb: 'Where you are',
    drawer: { close: 'Close', rule: 'Rule', denominator: 'Denominator', openDay: 'Open the day', openRecord: 'Open the record', none: 'Nothing behind this number yet.' },
    blocks: {
      instruments: 'Instruments',
      platforms: 'Platforms',
      sessions: 'Sessions',
      slots: 'Recurring slots',
      sleep: 'Sleep edge',
      calendar: 'Calendar',
      strips: 'Active time by hour',
      byDay: 'By day',
      weekdays: 'Weekday totals',
      inside: 'Inside a session',
      beginEnd: 'How sessions begin and end',
      returns: 'Back within',
      nightShare: 'Night share',
      drift: 'First and last reel',
      eveningSlots: 'Evening slots',
      lengths: 'Visit length',
      completion: 'Completion',
      facts: 'How I watch',
      records: 'Records',
      share: 'Share of all platforms',
      hourShare: 'Share by hour',
      revisited: 'Reels seen more than once',
    },
    hints: {
      instruments: 'thin bar: your own previous ranges of this length · dot: this range · pNN: its rank among them',
      sessionsOther: 'other platforms dimmed',
      entry: 'began from',
      endCause: 'last reel',
      passes: 'reels scrolled past without playing',
      unknownFacts: 'older visits carry no such facts',
    },
    entry: { feed: 'feed', link: 'direct link', external: 'external site', unknown: 'unknown' },
    endCause: { next: 'swiped', ended: 'ended', closed: 'closed', left: 'left', unknown: 'unknown' },
    percentile(value: number): string {
      return `p${value}`;
    },
    perDay(rate: string): string {
      return `${rate} a day`;
    },
    ofAll(share: string): string {
      return `${share} of all platforms`;
    },
    browserClosed: 'browser closed',
    witnessed(share: string): string {
      return `browser open ${share} of the gap`;
    },
    muted(share: string): string {
      return `${share} of active time muted`;
    },
    fast(count: number, max: string): string {
      return `${count} ${count === 1 ? 'visit' : 'visits'} above 1× · max ${max}`;
    },
    passes(total: number, perSession: string): string {
      return `${total} reels scrolled past · ${perSession} a session`;
    },
    back(count: number): string {
      return `${count} by scrolling back`;
    },
    calendarLabel: 'One cell per day, darker is more active time. Open a day.',
    weekdayLabel: 'Mean active time per weekday',
    customFrom: 'From',
    customTo: 'To',
    apply: 'Apply',
    settings: {
      sessionGap: 'Session gap',
      sessionGapHint: 'Visits closer than this form one session. Every number recomputes. The trace study used 181 s; v1 used 60 s.',
      gaps: { 60000: '60 s', 180000: '3 min', 300000: '5 min' } as Record<number, string>,
      nightWindow: 'Night window',
      nightWindowHint: 'Hours counted as evening and night.',
      windows: { '18-6': '18:00–06:00', '22-6': '22:00–06:00' },
      openOn: 'Open on',
      openOnHint: 'The page the app starts on.',
      theme: 'Theme',
      exports: 'Export',
      exportsHint: 'Rollups for the selected range, or every stored visit. One envelope, with your time zone.',
      data: 'Data',
      dataHint(visits: number, days: number): string {
        return `${visits} visits over ${days} recorded days, kept forever, locally. Nothing leaves this browser.`;
      },
      keys: 'Keys',
      name: 'Name',
      nameHint: 'Shown on the account block. Stays in this browser.',
    },
    accountSubtitle: 'this browser · doomgauge-v2',
    empty: 'Nothing recorded in this range.',
    unavailable: 'Unavailable',
  },
  classes: { open: 'open now', interrupted: 'interrupted', skip: 'quick skip', loop: 'loop', full: 'full', skim: 'skim' } satisfies Record<VisitClass, string>,
  unknown: 'unknown',

  metrics: {
    active: 'Active time',
    runs: 'Runs',
    gap: 'Return interval, median',
    runLength: 'Run length, median',
    night: 'Evening and night, 18:00 to 06:00',
    perDay(rate: string): string {
      return `${rate} a day`;
    },
    p90(duration: string): string {
      return `p90 ${duration}`;
    },
    longest(duration: string): string {
      return `longest ${duration}`;
    },
  },
  baseline: {
    review: 'thin bar: the previous 4 ranges of this length, dot: this range',
    popup: 'bar: last 4 weeks by this hour',
    none: 'no baseline yet',
    range(low: string, high: string): string {
      return `baseline ${low} to ${high}`;
    },
  },

  review: {
    readAt(clock: string): string {
      return `Read at ${clock}. Reload to read again.`;
    },
    sections: {
      baseline: 'Baseline',
      runs: 'Runs',
      inside: 'Inside a run',
      endings: 'How runs end',
      viewing: 'Viewing',
      records: 'Records',
      sleep: 'Sleep edge',
      density: 'Where the range sits',
      weeks: 'Across weeks',
    },
    runsHint(count: number): string {
      return `${count} · bar is wall time, colours are platforms inside the run`;
    },
    runsLabel: 'Every run on a 24-hour line per day',
    insideHint(count: number): string {
      return `first third → last third, ${count} ${count === 1 ? 'run' : 'runs'} of 3 min or more`;
    },
    insideNone: 'No run of 3 minutes or more in this range.',
    legend: {
      full: 'ended on a full watch',
      skim: 'ended on a skim',
      skip: 'ended on a skip',
      rebound: 'back within 15 min',
      night: '18:00 to 06:00',
    },
    anatomy: { pace: 'Pace, visits per min', completion: 'Completion', skips: 'Skips', attention: 'Attention ratio', hops: 'Platform hops, by position' },
    hopCounts(first: number, middle: number, last: number): string {
      return `${first} · ${middle} · ${last}`;
    },
    endingClasses(full: number, skim: number, skip: number): string {
      return `${full} full · ${skim} skim · ${skip} skip`;
    },
    endingOther(open: number, interrupted: number): string {
      return `${open} open · ${interrupted} interrupted`;
    },
    rebounds(count: number, total: number): string {
      return `${count} of ${total} came back within 15 min`;
    },
    starts(youtube: number, instagram: number, facebook: number): string {
      return `runs start on YouTube ${youtube} · Instagram ${instagram} · Facebook ${facebook}`;
    },
    endCause: 'End cause, swipe or video ended, is not recorded yet.',
    sleepHint: 'last reel of the night to first reel of the morning',
    sleepLabel: 'Each night: last reel, offline window, first reel next morning',
    sleepMedian(duration: string): string {
      return `Median offline window ${duration}.`;
    },
    sleepNote: 'Reel-free time only. Sleep is not recorded.',
    densityHint: 'active time by hour, darker is more',
    densityLabel: 'Active time by hour across the range',
    densityTop(share: string, hours: string): string {
      return `${share} in the top 3 hours: ${hours}`;
    },
    weeksHint: 'shapes only until there are 28 recorded days',
    weeksAfter(recorded: number): string {
      return `After 28 days. ${recorded} recorded.`;
    },
    weeksPanels: {
      weekday: 'Weekday profile',
      stability: 'Week to week similarity',
      drift: 'First and last reel drift',
      shares: 'Platform share per week',
      dose: 'Day total vs next first reel',
    },
    weeksHints: {
      weekday: 'mean active time per weekday over the range',
      stability: 'cosine similarity of each week\'s 24-hour vector to the week before · 1 is the same shape',
      drift: 'first reel and last reel of each recorded day, as clock time',
      shares: 'active time split by platform, one column per week',
      dose: 'each dot is a day: its active time against the next morning\'s first reel',
    },
    weeksNeeds(recorded: number): string {
      return `Needs 28 recorded days for these to mean anything. ${recorded} recorded so far.`;
    },
    correlation(rho: number, pairs: number): string {
      return `rank correlation ${rho >= 0 ? '+' : ''}${rho.toFixed(2)} over ${pairs} day pairs`;
    },
    tooFewPairs: 'fewer than 5 day pairs',
    trend(name: string, minutesPerWeek: number, totalMinutes: number): string {
      const direction = minutesPerWeek > 0 ? 'later' : 'earlier';
      return `${name} ${direction} by ${Math.abs(Math.round(minutesPerWeek))} min a week · ${totalMinutes >= 0 ? '+' : '−'}${Math.abs(Math.round(totalMinutes))} min across the range`;
    },
    trendFlat(name: string): string {
      return `${name}: no drift`;
    },
    meanLine: 'mean',
    span: 'reel day span',
    spanHint: 'last reel minus first reel on each day · the band between the two lines',
    weekShapes: 'Week shapes',
    weekShapesHint: 'each row is one week\'s active time by hour, darker is more · the number is its cosine similarity to the week above, 1 is the same shape',
    vsPrevious: 'vs previous',
    filterUi: {
      title: 'Filters',
      add: 'Add filter',
      clear: 'Clear',
      remove: 'Remove filter',
      condition: 'Condition',
      selectValues: 'choose values',
      minutes: 'minutes of active time',
      fields: { platform: 'Platform', daypart: 'Daypart', class: 'Visit class', active: 'Active time' },
      operators: { in: 'is any of', notin: 'is none of', gte: 'at least', lte: 'at most' },
    },
    filtersActive(count: number): string {
      return count === 0 ? 'Filters' : `Filters · ${count}`;
    },
    trendLine: 'trend',
    weekdays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    footer: {
      visits(count: number): string {
        return `${count} visits`;
      },
      interrupted(count: number): string {
        return `${count} interrupted`;
      },
      gap: 'Run gap 3 min',
      night: 'Night 18:00 to 06:00',
      local: 'Recorded locally in this browser.',
    },
    day: {
      back: 'Back to the range',
      summary(runs: number, visits: number, active: string, interrupted: number, gap: string): string {
        return `${runs} runs · ${visits} visits · ${active} active · ${interrupted} interrupted · return interval median ${gap}`;
      },
      runTitle(index: number): string {
        return `Run ${index}`;
      },
      runSub(from: string, to: string, active: string, wall: string, visits: number): string {
        return `${from} to ${to} · ${active} active of ${wall} present · ${visits} visits`;
      },
      columns: { start: 'Start', platform: 'Platform', reel: 'Reel', active: 'Active', video: 'Video', watched: 'Watched', end: 'End' },
      note: 'Watched = active time over video length. Above 1× means loops. Quick skip = completed with under 3 s active.',
      openDay(label: string): string {
        return `Open ${label}, visits by run`;
      },
    },
    filters: {
      group: 'Filters',
      platforms: 'Platforms',
      dayparts: 'Dayparts',
      clear: 'Clear',
      active(platforms: string, dayparts: string): string {
        return `Filter: ${platforms || 'all platforms'} · ${dayparts || 'all dayparts'}`;
      },
    },
    dayparts: { night: 'Night 00–06', morning: 'Morning 06–12', afternoon: 'Afternoon 12–18', evening: 'Evening 18–24' },
    returns: {
      title: 'Back within',
      horizon(minutes: number): string {
        return `${minutes} min`;
      },
      observed(returns: number, origins: number): string {
        return `${returns} of ${origins} runs`;
      },
      coverage(covered: number, origins: number): string {
        return `${covered} of ${origins} runs have a full window so far`;
      },
    },
    repeats(count: number, reels: number): string {
      return count === 0 ? 'no repeat visits' : `${count} repeat ${count === 1 ? 'visit' : 'visits'} of ${reels} ${reels === 1 ? 'reel' : 'reels'}`;
    },
    viewing: {
      durations: 'Visit length, active time',
      completions: 'Completion, active over video length',
      unknown(count: number): string {
        return `${count} without a video length`;
      },
      stats(skips: number, completed: number, median: string, mean: string): string {
        return `${skips} quick skips of ${completed} completed · median ${median} · mean ${mean}`;
      },
    },
    recurrence: {
      title: 'Recurring slots',
      slot(from: string, to: string, days: number, recorded: number): string {
        return `${from}–${to} on ${days} of ${recorded} recorded days`;
      },
      none(recorded: number): string {
        return `No slot recurs on 3 days and 30% of the ${recorded} recorded days.`;
      },
      unavailable: 'Needs 3 recorded days.',
    },
    records: {
      title: 'Records',
      quickSkipsOnly: 'Quick skips only',
      sort: 'Sort',
      sortKeys: { start: 'Start', active: 'Active', elapsed: 'Elapsed' },
      direction: { asc: 'Ascending', desc: 'Descending' },
      pageSize: 'Rows',
      pageOf(page: number, pages: number, total: number): string {
        return `Page ${page} of ${pages} · ${total} visits`;
      },
      previousPage: 'Previous page',
      nextPage: 'Next page',
      repeat: 'repeat',
      columns: { start: 'Start', platform: 'Platform', reel: 'Reel', active: 'Active', elapsed: 'Elapsed', video: 'Video', watched: 'Watched', end: 'End' },
      empty: 'No visit matches.',
    },
    previousRange: 'faint bars: the previous range, same position',
    byDay: 'By day. Open a day to see its visits by run.',
    byDayColumns: { day: 'Day', platforms: 'Platforms', runs: 'Runs', first: 'First', last: 'Last', longest: 'Longest run', active: 'Active' },
  },

  popup: {
    tiles: {
      active(reels: number): string {
        return `active · ${reels} ${reels === 1 ? 'reel' : 'reels'}`;
      },
      runs(count: number): string {
        return `${count} ${count === 1 ? 'run' : 'runs'}`;
      },
      longest(duration: string): string {
        return `longest ${duration}`;
      },
      gap: 'gap between runs, median',
      pace: 'pace per min, start → end of runs',
      night: 'before 06:00 or after 18:00',
      endings: 'full · skim · skip',
      offline(last: string, first: string): string {
        return `offline before today · last reel ${last}, first ${first}`;
      },
      usual(value: string): string {
        return `usual ${value}`;
      },
      open(name: string): string {
        return `${name}, open details`;
      },
      hourLine: 'Active time by hour today, open the hour strip',
      dash: '—',
    },
    dialogs: {
      active: 'Active today',
      runs: 'Runs today',
      gaps: 'Gaps today',
      inside: "Inside today's runs",
      night: 'Night today',
      endings: "How today's runs ended",
      offline: 'Offline before today',
      close: 'Close',
      logs: 'the logs',
      attention: 'Attention',
      attentionNote: 'Attention = active over time in the viewer.',
      signals(skips: number, median: string, full: number, skim: number, loops: number): string {
        return `${skips} quick skips · median visit ${median} · ${full} full · ${skim} skim · ${loops} loops`;
      },
      nights: 'last 7 nights',
      gapsNote: 'Gaps between the end of one run and the start of the next, today.',
      nightNote(night: string, day: string): string {
        return `${night} between 18:00 and 06:00, ${day} between 06:00 and 18:00.`;
      },
      noRuns: 'No run yet today.',
      noGaps: 'One run so far, so no gap yet.',
      runColumns: { start: 'Start', platforms: 'Platforms · ended', reels: 'Reels', active: 'Active' },
      nightColumns: { night: 'Night', last: 'Last', first: 'First', offline: 'Offline' },
      backIn(duration: string): string {
        return `back in ${duration}`;
      },
      hopAt(from: string, to: string, minute: number, of: number): string {
        return `${from} → ${to} at minute ${minute} of ${of}`;
      },
      noHop: 'no platform change',
      thirds: 'Hollow dot: first third of the run. Filled: last third.',
    },
  },
};
