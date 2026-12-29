import { describe, it, expect } from 'vitest';
import { parseVideoUrl } from './purposeVideo';

const youtube = (query = 'rel=0') => ({ kind: 'embed', provider: 'youtube', src: `https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?${query}` });

describe('parseVideoUrl', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com/watch?v=dQw4w9WgXcQ&list=PL123',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    '  https://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ  ',
  ])('plays the YouTube link %s from youtube-nocookie.com', (url) => {
    expect(parseVideoUrl(url)).toEqual(youtube());
  });

  it('keeps the start time of a YouTube link', () => {
    expect(parseVideoUrl('https://youtu.be/dQw4w9WgXcQ?t=90')).toEqual(youtube('rel=0&start=90'));
    expect(parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s')).toEqual(youtube('rel=0&start=90'));
  });

  it('plays Vimeo links with "do not track", keeping the hash of unlisted videos', () => {
    expect(parseVideoUrl('https://vimeo.com/76979871')).toEqual({ kind: 'embed', provider: 'vimeo', src: 'https://player.vimeo.com/video/76979871?dnt=1' });
    expect(parseVideoUrl('https://vimeo.com/76979871/abc123')).toEqual({
      kind: 'embed',
      provider: 'vimeo',
      src: 'https://player.vimeo.com/video/76979871?dnt=1&h=abc123',
    });
    expect(parseVideoUrl('https://player.vimeo.com/video/76979871?h=abc123')?.src).toBe('https://player.vimeo.com/video/76979871?dnt=1&h=abc123');
  });

  it('plays direct links to video files in the browser player', () => {
    expect(parseVideoUrl('https://cdn.example.org/videos/purpose.mp4')).toEqual({ kind: 'file', src: 'https://cdn.example.org/videos/purpose.mp4' });
    expect(parseVideoUrl('https://cdn.example.org/purpose.WEBM?v=2')?.kind).toBe('file');
  });

  it.each([
    ['nothing', ''],
    ['blank', '   '],
    ['not a link', 'my video'],
    ['not https', 'http://cdn.example.org/purpose.mp4'],
    ['a web page', 'https://example.org/about'],
    ['a YouTube channel', 'https://www.youtube.com/@thetrevorproject'],
    ['a broken YouTube id', 'https://youtu.be/abc'],
    ['a Vimeo page that is not a video', 'https://vimeo.com/channels/staffpicks'],
    ['a javascript link', 'javascript:alert(1)'],
  ])('refuses %s', (_name, url) => {
    expect(parseVideoUrl(url)).toBeNull();
  });

  it('refuses a missing link', () => {
    expect(parseVideoUrl(undefined)).toBeNull();
    expect(parseVideoUrl(null)).toBeNull();
  });
});
