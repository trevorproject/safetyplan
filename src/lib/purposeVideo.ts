/**
 * The purpose video of the home page (MPI-250): admins paste a link on the
 * admin page and visitors see it in a player under the intro. Only links a
 * player can actually play are accepted; anything else (or no link) means the
 * home page shows no video area at all, so visitors never see an empty box.
 */

/** How a link is played: an embedded YouTube/Vimeo player, or the browser's own player for a video file. */
export type VideoSource =
  | { kind: 'embed'; provider: 'youtube' | 'vimeo'; src: string }
  | { kind: 'file'; src: string };

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const YOUTUBE_ID = /^[\w-]{11}$/;
const VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']);
/** Formats every current browser can play in a `<video>` element. */
const VIDEO_FILE = /\.(mp4|m4v|webm|ogv|ogg)$/i;

/** `t=90`, `t=1m30s`, `start=90` → seconds, or 0. */
function startSeconds(value: string | null): number {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  if (!match || !match[0]) return 0;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

function youtubeId(url: URL): string | null {
  const parts = url.pathname.split('/').filter(Boolean);
  if (url.hostname === 'youtu.be') return parts[0] ?? null;
  if (!YOUTUBE_HOSTS.has(url.hostname)) return null;
  if (parts[0] === 'watch') return url.searchParams.get('v');
  if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) return parts[1] ?? null;
  return null;
}

/**
 * What player a link needs, or `null` when it can't be played: not https, or
 * not a YouTube video, a Vimeo video, or a link straight to an .mp4, .m4v,
 * .webm or .ogg/.ogv file. YouTube plays from youtube-nocookie.com and Vimeo
 * with "do not track", so watching sets no tracking cookies.
 */
export function parseVideoUrl(raw: string | undefined | null): VideoSource | null {
  const text = raw?.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  url.hostname = url.hostname.toLowerCase();

  const ytId = youtubeId(url);
  if (ytId !== null) {
    if (!YOUTUBE_ID.test(ytId)) return null;
    const params = new URLSearchParams({ rel: '0' });
    const start = startSeconds(url.searchParams.get('t') ?? url.searchParams.get('start'));
    if (start > 0) params.set('start', String(start));
    return { kind: 'embed', provider: 'youtube', src: `https://www.youtube-nocookie.com/embed/${ytId}?${params}` };
  }

  if (VIMEO_HOSTS.has(url.hostname)) {
    const parts = url.pathname.split('/').filter(Boolean);
    // vimeo.com/<id>, vimeo.com/<id>/<hash> (unlisted), player.vimeo.com/video/<id>?h=<hash>
    const [id, hash] = url.hostname === 'player.vimeo.com' ? (parts[0] === 'video' ? [parts[1], url.searchParams.get('h')] : []) : [parts[0], parts[1]];
    if (!id || !/^\d+$/.test(id)) return null;
    const params = new URLSearchParams({ dnt: '1' });
    if (hash && /^[\da-f]+$/i.test(hash)) params.set('h', hash);
    return { kind: 'embed', provider: 'vimeo', src: `https://player.vimeo.com/video/${id}?${params}` };
  }

  if (VIDEO_FILE.test(url.pathname)) return { kind: 'file', src: url.href };
  return null;
}
