import { PLATFORMS, type Platform } from './visit';

export const PLATFORM_HOSTS: Record<Platform, string> = {
  youtube: 'www.youtube.com',
  instagram: 'www.instagram.com',
  facebook: 'www.facebook.com',
  tiktok: 'www.tiktok.com',
};

/** Only dedicated viewer routes carry a route id. Ids are bounded so a page cannot push an oversized path. */
const ROUTE_PATTERNS: Record<Platform, RegExp> = {
  youtube: /^\/shorts\/([\w-]{1,64})\/?$/,
  instagram: /^\/reels?\/([\w-]{1,64})\/?$/,
  facebook: /^\/reels?\/([\w-]{1,64})\/?$/,
  tiktok: /^\/@[\w.-]{1,32}\/video\/(\d{1,32})\/?$/,
};

/** Vertical short-video feed routes on TikTok where videos advance without changing pathname. */
const TIKTOK_FEED_ROUTE = /^\/(?:(?:foryou|following|friends)\/?)?$/;

export const REEL_ID_PATTERN = /^[\w-]{1,64}$/;

function parseUrl(url: string): URL | undefined {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
}

export function platformForUrl(url: string | undefined): Platform | undefined {
  if (!url) {
    return undefined;
  }
  const parsed = parseUrl(url);
  if (!parsed || parsed.protocol !== 'https:' || parsed.port !== '') {
    return undefined;
  }
  return PLATFORMS.find((platform) => PLATFORM_HOSTS[platform] === parsed.hostname);
}

export function platformOrigin(platform: Platform): string {
  return `https://${PLATFORM_HOSTS[platform]}`;
}

/** The route id when `url` is a dedicated viewer on `platform`, otherwise `undefined`. */
export function reelIdFromUrl(platform: Platform, url: string): string | undefined {
  const parsed = parseUrl(url);
  if (!parsed || parsed.protocol !== 'https:' || parsed.port !== '' || parsed.hostname !== PLATFORM_HOSTS[platform]) {
    return undefined;
  }
  const match = parsed.pathname.match(ROUTE_PATTERNS[platform]);
  return match?.[1];
}

/** True when `url` is a tracked short-video surface on `platform` (dedicated viewer or TikTok vertical feed). */
export function isReelSurfaceUrl(platform: Platform, url: string): boolean {
  if (reelIdFromUrl(platform, url) !== undefined) {
    return true;
  }
  if (platform !== 'tiktok') {
    return false;
  }
  const parsed = parseUrl(url);
  if (!parsed || parsed.protocol !== 'https:' || parsed.port !== '' || parsed.hostname !== PLATFORM_HOSTS.tiktok) {
    return false;
  }
  return TIKTOK_FEED_ROUTE.test(parsed.pathname);
}
