import { describe, expect, test } from 'bun:test';

import { isReelSurfaceUrl, platformForUrl, reelIdFromUrl } from './platforms';

describe('platformForUrl', () => {
  test('maps the four www hosts over https only', () => {
    expect(platformForUrl('https://www.youtube.com/shorts/abc')).toBe('youtube');
    expect(platformForUrl('https://www.instagram.com/')).toBe('instagram');
    expect(platformForUrl('https://www.facebook.com/reel/1')).toBe('facebook');
    expect(platformForUrl('https://www.tiktok.com/foryou')).toBe('tiktok');
    expect(platformForUrl('http://www.youtube.com/shorts/abc')).toBeUndefined();
    expect(platformForUrl('https://www.youtube.com:8443/shorts/abc')).toBeUndefined();
    expect(platformForUrl('https://m.youtube.com/shorts/abc')).toBeUndefined();
    expect(platformForUrl('https://m.tiktok.com/v/123')).toBeUndefined();
    expect(platformForUrl('https://www.youtube.com.evil.test/shorts/abc')).toBeUndefined();
    expect(platformForUrl('not a url')).toBeUndefined();
    expect(platformForUrl(undefined)).toBeUndefined();
  });
});

describe('reelIdFromUrl & isReelSurfaceUrl', () => {
  test('accepts dedicated viewer routes including TikTok videos', () => {
    expect(reelIdFromUrl('youtube', 'https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(reelIdFromUrl('youtube', 'https://www.youtube.com/shorts/dQw4w9WgXcQ/?feature=share')).toBe('dQw4w9WgXcQ');
    expect(reelIdFromUrl('instagram', 'https://www.instagram.com/reel/C9xYz_12-ab/')).toBe('C9xYz_12-ab');
    expect(reelIdFromUrl('instagram', 'https://www.instagram.com/reels/C9xYz_12-ab')).toBe('C9xYz_12-ab');
    expect(reelIdFromUrl('facebook', 'https://www.facebook.com/reel/1234567890')).toBe('1234567890');
    expect(reelIdFromUrl('tiktok', 'https://www.tiktok.com/@creator.name/video/7412345678901234567')).toBe('7412345678901234567');
    expect(reelIdFromUrl('tiktok', 'https://www.tiktok.com/@creator/video/7412345678901234567/?is_from_webapp=1')).toBe('7412345678901234567');
  });

  test('TikTok vertical feed surfaces qualify while messages, profiles, live, and search do not', () => {
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/')).toBe(true);
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/foryou')).toBe(true);
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/following/')).toBe(true);
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/friends')).toBe(true);
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/@creator/video/7412345678901234567')).toBe(true);
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/@creator')).toBe(false);
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/messages')).toBe(false);
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/live')).toBe(false);
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/search?q=cats')).toBe(false);
    expect(isReelSurfaceUrl('tiktok', 'https://www.tiktok.com/upload')).toBe(false);
  });

  test('rejects feeds, messages, previews, other platforms and oversized ids', () => {
    expect(reelIdFromUrl('youtube', 'https://www.youtube.com/')).toBeUndefined();
    expect(reelIdFromUrl('youtube', 'https://www.youtube.com/watch?v=abc')).toBeUndefined();
    expect(reelIdFromUrl('youtube', 'https://www.youtube.com/shorts/')).toBeUndefined();
    expect(reelIdFromUrl('youtube', 'https://www.youtube.com/shorts/abc/extra')).toBeUndefined();
    expect(reelIdFromUrl('instagram', 'https://www.instagram.com/reels/')).toBeUndefined();
    expect(reelIdFromUrl('instagram', 'https://www.instagram.com/direct/inbox/')).toBeUndefined();
    expect(reelIdFromUrl('instagram', 'https://www.instagram.com/p/C9xYz/')).toBeUndefined();
    expect(reelIdFromUrl('facebook', 'https://www.facebook.com/watch/?v=1')).toBeUndefined();
    expect(reelIdFromUrl('facebook', 'https://www.instagram.com/reel/abc')).toBeUndefined();
    expect(reelIdFromUrl('tiktok', 'https://www.tiktok.com/foryou')).toBeUndefined();
    expect(reelIdFromUrl('tiktok', 'https://www.tiktok.com/@creator/photo/7412345678901234567')).toBeUndefined();
    expect(reelIdFromUrl('youtube', `https://www.youtube.com/shorts/${'a'.repeat(65)}`)).toBeUndefined();
    expect(reelIdFromUrl('youtube', `https://www.youtube.com/shorts/${'a'.repeat(64)}`)).toBe('a'.repeat(64));
  });
});
