// Finds the one reel the page is showing, or nothing. Only dedicated viewer routes count,
// and a video qualifies only when it is mostly on screen and the thing under its center is
// the video itself or its own player controls.

import { isReelSurfaceUrl, reelIdFromUrl } from '../shared/platforms';
import type { Platform } from '../shared/visit';

export const MIN_VISIBLE_FRACTION = 0.5;
/** The video must fill at least this much of its controls container. */
export const MIN_PLAYER_VIDEO_AREA_FRACTION = 0.5;
export const PLAYER_BOUNDS_TOLERANCE_PX = 2;

export interface Viewport {
  width: number;
  height: number;
}

export interface ReelCandidate {
  video: HTMLVideoElement;
  reelId?: string;
}

type Rect = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom' | 'width' | 'height'>;

export function visibleFraction(rect: Rect, viewport: Viewport): number {
  const area = rect.width * rect.height;
  if (!Number.isFinite(area) || area <= 0) {
    return 0;
  }
  const visibleWidth = Math.max(0, Math.min(viewport.width, rect.right) - Math.max(0, rect.left));
  const visibleHeight = Math.max(0, Math.min(viewport.height, rect.bottom) - Math.max(0, rect.top));
  return (visibleWidth * visibleHeight) / area;
}

/** True when `hit` is the video or sits inside a container that belongs to this video alone. */
function isPlayerSurface(video: HTMLVideoElement, hit: Element | null, rect: Rect): boolean {
  if (hit === video) {
    return true;
  }
  if (!hit) {
    return false;
  }
  let container = video.parentElement;
  while (container && !container.contains(hit)) {
    container = container.parentElement;
  }
  if (!container || container.matches('body, html, main, [role="main"]')) {
    return false;
  }
  const dialog = hit.closest('dialog, [role="dialog"]');
  if (dialog && !dialog.contains(video)) {
    return false;
  }
  const bounds = container.getBoundingClientRect();
  const tolerance = PLAYER_BOUNDS_TOLERANCE_PX;
  const withinContainer = rect.left >= bounds.left - tolerance
    && rect.right <= bounds.right + tolerance
    && rect.top >= bounds.top - tolerance
    && rect.bottom <= bounds.bottom + tolerance;
  const containerArea = bounds.width * bounds.height;
  const videoFraction = containerArea > 0 ? (rect.width * rect.height) / containerArea : 0;
  if (!withinContainer || videoFraction < MIN_PLAYER_VIDEO_AREA_FRACTION) {
    return false;
  }
  const videos = container.querySelectorAll('video');
  return videos.length === 1 && videos[0] === video;
}

/**
 * YouTube keeps several Shorts renderers mounted and the URL can lag the playing one.
 * When renderers carry ids, the candidate must be in the renderer matching the route.
 */
function matchesYouTubeRoute(video: HTMLVideoElement, routeId: string, hasLabelledRenderers: boolean): boolean {
  if (!hasLabelledRenderers) {
    return true;
  }
  const own = video.closest('ytd-reel-video-renderer');
  return own?.getAttribute('video-id') === routeId;
}

const TIKTOK_XGWRAPPER_ID = /(\d{10,32})$/;
const TIKTOK_VIDEO_HREF = /\/video\/(\d{1,32})(?:[/?#]|$)/;

/** Extracts the active TikTok video id from the enclosing xgplayer wrapper or feed item link, if present. */
function tiktokFeedReelId(video: HTMLVideoElement): string | undefined {
  const xg = video.closest('[id*="xgwrapper"]');
  const xgId = xg?.getAttribute('id')?.match(TIKTOK_XGWRAPPER_ID)?.[1];
  if (xgId) return xgId;
  const item = video.closest('article, [data-e2e="recommend-list-item-container"], [data-e2e="follow-list-item-container"], [data-e2e="feed-video"]');
  if (item) {
    for (const link of item.querySelectorAll('a[href*="/video/"]')) {
      const match = link.getAttribute('href')?.match(TIKTOK_VIDEO_HREF)?.[1];
      if (match) return match;
    }
  }
  return undefined;
}

export function findReel(
  platform: Platform,
  doc: Document = document,
  viewport: Viewport = { width: innerWidth, height: innerHeight },
): ReelCandidate | undefined {
  const href = doc.location.href;
  const routeId = reelIdFromUrl(platform, href);
  if (!routeId && !isReelSurfaceUrl(platform, href)) {
    return undefined;
  }
  const hasLabelledRenderers = platform === 'youtube' && doc.querySelectorAll('ytd-reel-video-renderer[video-id]').length > 0;
  // Batch rect reads before elementFromPoint() hit-testing to avoid interleaved layout thrashing.
  const visible: { video: HTMLVideoElement; rect: DOMRect }[] = [];
  for (const video of doc.querySelectorAll('video')) {
    const rect = video.getBoundingClientRect();
    if (visibleFraction(rect, viewport) >= MIN_VISIBLE_FRACTION) {
      visible.push({ video, rect });
    }
  }
  let candidate: ReelCandidate | undefined;
  for (const { video, rect } of visible) {
    const centerX = (Math.max(0, rect.left) + Math.min(viewport.width, rect.right)) / 2;
    const centerY = (Math.max(0, rect.top) + Math.min(viewport.height, rect.bottom)) / 2;
    const hit = doc.elementFromPoint(centerX, centerY);
    if (!isPlayerSurface(video, hit, rect)) {
      continue;
    }
    if (platform === 'youtube' && routeId && !matchesYouTubeRoute(video, routeId, hasLabelledRenderers)) {
      continue;
    }
    if (candidate) {
      // Two qualifying players means the route does not identify what is playing.
      return undefined;
    }
    const reelId = routeId ?? (platform === 'tiktok' ? tiktokFeedReelId(video) : undefined);
    candidate = { video, reelId };
  }
  return candidate;
}
