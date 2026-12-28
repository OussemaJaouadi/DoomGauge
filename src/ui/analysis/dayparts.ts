// Dayparts by start hour (R19). The rule engine that uses them lives in filters.ts.

export const DAYPARTS = ['night', 'morning', 'afternoon', 'evening'] as const;
export type Daypart = (typeof DAYPARTS)[number];

/** Local start hours, inclusive start, exclusive end. */
export const DAYPART_HOURS: Record<Daypart, [number, number]> = {
  night: [0, 6],
  morning: [6, 12],
  afternoon: [12, 18],
  evening: [18, 24],
};

export function daypartOf(instant: number): Daypart {
  const hour = new Date(instant).getHours();
  for (const part of DAYPARTS) {
    const [from, to] = DAYPART_HOURS[part];
    if (hour >= from && hour < to) {
      return part;
    }
  }
  return 'night';
}
