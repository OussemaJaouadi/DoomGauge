// Shared contract for the opt-in in-the-moment Reel Mirror (off by default).
// Persisted in IndexedDB `meta` so both extension pages and collectors share it without new permissions.

export const AIRLOCK_MINUTES = [0, 15, 20, 30] as const;
export type AirlockMinutes = (typeof AIRLOCK_MINUTES)[number];
export const WIND_DOWN_MINUTES = [22 * 60, 22 * 60 + 30, 23 * 60, 23 * 60 + 30, 24 * 60] as const;
export type WindDownMinutes = (typeof WIND_DOWN_MINUTES)[number];

export interface MirrorConfig {
  pill: boolean;
  airlockMinutes: AirlockMinutes;
  airlockAtWindDown: boolean;
  windDownMinutes: WindDownMinutes;
}

export const DEFAULT_MIRROR_CONFIG: MirrorConfig = {
  pill: false,
  airlockMinutes: 0,
  airlockAtWindDown: false,
  windDownMinutes: 23 * 60,
};

export function parseMirrorConfig(value: unknown): MirrorConfig | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  const { pill, airlockMinutes, airlockAtWindDown, windDownMinutes } = record;
  if (typeof pill !== 'boolean' || typeof airlockAtWindDown !== 'boolean') {
    return undefined;
  }
  if (!(AIRLOCK_MINUTES as readonly unknown[]).includes(airlockMinutes)) {
    return undefined;
  }
  if (!(WIND_DOWN_MINUTES as readonly unknown[]).includes(windDownMinutes)) {
    return undefined;
  }
  return {
    pill,
    airlockMinutes: airlockMinutes as AirlockMinutes,
    airlockAtWindDown,
    windDownMinutes: windDownMinutes as WindDownMinutes,
  };
}
