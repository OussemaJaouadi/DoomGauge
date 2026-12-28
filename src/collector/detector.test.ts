import { describe, expect, test } from 'bun:test';

import { findReel, visibleFraction } from './detector';
import { FakeDocument, FakeElement, FakeVideo, mountPlayer } from './testSupport';

const VIEWPORT = { width: 100, height: 100 };

function doc(href: string): FakeDocument {
  const document = new FakeDocument();
  document.location.href = href;
  return document;
}

function find(document: FakeDocument, platform: 'youtube' | 'instagram' | 'facebook' = 'instagram') {
  return findReel(platform, document as unknown as Document, VIEWPORT);
}

describe('visibleFraction', () => {
  test('measures the on-screen share of a rectangle', () => {
    expect(visibleFraction({ left: 0, right: 100, top: 0, bottom: 100, width: 100, height: 100 }, VIEWPORT)).toBe(1);
    expect(visibleFraction({ left: 0, right: 100, top: 50, bottom: 150, width: 100, height: 100 }, VIEWPORT)).toBe(0.5);
    expect(visibleFraction({ left: 0, right: 100, top: 100, bottom: 200, width: 100, height: 100 }, VIEWPORT)).toBe(0);
    expect(visibleFraction({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }, VIEWPORT)).toBe(0);
  });
});

describe('findReel', () => {
  test('SVG and transparent controls qualify one visible player among seven videos', () => {
    const document = doc('https://www.instagram.com/reels/DdIdLFeR007/');
    const { player, video, controls } = mountPlayer(document);
    const button = new FakeElement('BUTTON');
    const svg = new FakeElement('SVG');
    const path = new FakeElement('PATH');
    controls.append(button);
    button.append(svg);
    svg.append(path);
    for (let index = 1; index < 7; index++) {
      const preload = new FakeVideo();
      preload.top = index * 100;
      document.body.append(preload);
    }
    document.hit = path;
    expect(find(document)?.video).toBe(video as unknown as HTMLVideoElement);
    expect(find(document)?.reelId).toBe('DdIdLFeR007');
    document.hit = controls;
    expect(find(document)?.video).toBe(video as unknown as HTMLVideoElement);
    document.hit = player;
    expect(find(document)?.video).toBe(video as unknown as HTMLVideoElement);
    document.hit = video;
    expect(find(document)?.video).toBe(video as unknown as HTMLVideoElement);
  });

  test('rejects a container the video does not mostly fill, page wrappers, foreign overlays and dialogs', () => {
    const document = doc('https://www.instagram.com/reels/DdIdLFeR007/');
    const { player, video, controls } = mountPlayer(document);
    player.width = 120;
    expect(find(document)?.video).toBe(video as unknown as HTMLVideoElement);
    player.width = 220;
    expect(find(document)).toBeUndefined();
    player.width = 100;
    const overlay = new FakeElement('DIV');
    document.body.append(overlay);
    document.hit = overlay;
    expect(find(document)).toBeUndefined();
    const dialog = new FakeElement('DIALOG');
    player.append(dialog);
    document.hit = dialog;
    expect(find(document)).toBeUndefined();
    document.hit = controls;
    const second = new FakeVideo();
    second.top = 100;
    player.append(second);
    expect(find(document)).toBeUndefined();
  });

  test('a null hit or an off-screen video never qualifies', () => {
    const document = doc('https://www.facebook.com/reel/123');
    const { video } = mountPlayer(document);
    document.hit = null;
    expect(find(document, 'facebook')).toBeUndefined();
    document.hit = video;
    video.top = 60;
    expect(find(document, 'facebook')).toBeUndefined();
    video.top = 50;
    expect(find(document, 'facebook')?.video).toBe(video as unknown as HTMLVideoElement);
  });

  test('two qualifying players mean no reel', () => {
    const document = doc('https://www.facebook.com/reel/123');
    const first = mountPlayer(document);
    const second = mountPlayer(document);
    document.hit = null;
    first.video.getBoundingClientRect = () => ({ left: 0, right: 50, top: 0, bottom: 100, width: 50, height: 100 });
    second.video.getBoundingClientRect = () => ({ left: 50, right: 100, top: 0, bottom: 100, width: 50, height: 100 });
    document.elementFromPoint = () => first.controls;
    first.player.getBoundingClientRect = first.video.getBoundingClientRect;
    second.player.getBoundingClientRect = second.video.getBoundingClientRect;
    const hits = [first.video, second.video];
    let call = 0;
    document.elementFromPoint = () => hits[call++ % 2]!;
    expect(find(document, 'facebook')).toBeUndefined();
  });

  test('feeds, messages and other hosts never qualify, whatever the DOM holds', () => {
    for (const href of [
      'https://www.instagram.com/',
      'https://www.instagram.com/direct/inbox/',
      'https://www.youtube.com/watch?v=abc',
      'https://www.facebook.com/',
      'https://m.youtube.com/shorts/abc',
    ]) {
      const document = doc(href);
      mountPlayer(document);
      expect(find(document, 'instagram')).toBeUndefined();
      expect(find(document, 'youtube')).toBeUndefined();
      expect(find(document, 'facebook')).toBeUndefined();
    }
  });

  test('YouTube: with labelled renderers the player must sit in the renderer matching the route', () => {
    const document = doc('https://www.youtube.com/shorts/ROUTE');
    const renderer = new FakeElement('YTD-REEL-VIDEO-RENDERER');
    renderer.setAttribute('video-id', 'OTHER');
    document.body.append(renderer);
    const player = new FakeElement('DIV');
    const video = new FakeVideo();
    renderer.append(player);
    player.append(video);
    document.hit = video;
    expect(find(document, 'youtube')).toBeUndefined();
    renderer.setAttribute('video-id', 'ROUTE');
    expect(find(document, 'youtube')?.video).toBe(video as unknown as HTMLVideoElement);
  });

  test('YouTube: a labelled renderer elsewhere rejects an unlabelled player', () => {
    const document = doc('https://www.youtube.com/shorts/ROUTE');
    const { video } = mountPlayer(document);
    const other = new FakeElement('YTD-REEL-VIDEO-RENDERER');
    other.setAttribute('video-id', 'OTHER');
    other.top = 500;
    document.body.append(other);
    document.hit = video;
    expect(find(document, 'youtube')).toBeUndefined();
    other.remove();
    expect(find(document, 'youtube')?.video).toBe(video as unknown as HTMLVideoElement);
  });
});
