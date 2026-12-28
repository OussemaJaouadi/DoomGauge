import { describe, expect, test } from 'bun:test';

import { platformForUrl, platformOrigin, reelIdFromUrl } from './platforms';

describe('platformForUrl', () => {
  test('maps the three www hosts over https only', () => {
    expect(platformForUrl('https://www.youtube.com/shorts/abc')).toBe('youtube');
    expect(platformForUrl('https://www.instagram.com/')).toBe('instagram');
    expect(platformForUrl('https://www.facebook.com/reel/1')).toBe('facebook');
    expect(platformForUrl('http://www.youtube.com/shorts/abc')).toBeUndefined();
    expect(platformForUrl('https://www.youtube.com:8443/shorts/abc')).toBeUndefined();
    expect(platformForUrl('https://m.youtube.com/shorts/abc')).toBeUndefined();
    expect(platformForUrl('https://www.youtube.com.evil.test/shorts/abc')).toBeUndefined();
    expect(platformForUrl('not a url')).toBeUndefined();
    expect(platformForUrl(undefined)).toBeUndefined();
  });

  test('origins match hosts', () => {
    expect(platformOrigin('instagram')).toBe('https://www.instagram.com');
  });
});

describe('reelIdFromUrl', () => {
  test('accepts dedicated viewer routes', () => {
    expect(reelIdFromUrl('youtube', 'https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(reelIdFromUrl('youtube', 'https://www.youtube.com/shorts/dQw4w9WgXcQ/?feature=share')).toBe('dQw4w9WgXcQ');
    expect(reelIdFromUrl('instagram', 'https://www.instagram.com/reel/C9xYz_12-ab/')).toBe('C9xYz_12-ab');
    expect(reelIdFromUrl('instagram', 'https://www.instagram.com/reels/C9xYz_12-ab')).toBe('C9xYz_12-ab');
    expect(reelIdFromUrl('facebook', 'https://www.facebook.com/reel/1234567890')).toBe('1234567890');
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
    expect(reelIdFromUrl('youtube', `https://www.youtube.com/shorts/${'a'.repeat(65)}`)).toBeUndefined();
    expect(reelIdFromUrl('youtube', `https://www.youtube.com/shorts/${'a'.repeat(64)}`)).toBe('a'.repeat(64));
  });
});
