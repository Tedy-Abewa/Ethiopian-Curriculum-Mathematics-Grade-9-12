const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

function parseTime(value) {
  if (value == null || value === '') return undefined;
  const trimmed = String(value).trim().toLowerCase();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);

  const clock = trimmed.match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})$/);
  if (clock) return Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);

  const units = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (units && units[0]) return Number(units[1] ?? 0) * 3600 + Number(units[2] ?? 0) * 60 + Number(units[3] ?? 0);
  return undefined;
}

/** @param {string} input */
export function parseYouTubeUrl(input) {
  try {
    const url = new URL(input.trim());
    const hostname = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    const isShort = hostname === 'youtu.be';
    const isYouTube = hostname === 'youtube.com' || hostname.endsWith('.youtube.com');
    if (!isShort && !isYouTube) return {videoId: undefined, start: undefined, playlistId: undefined};

    const parts = url.pathname.split('/').filter(Boolean);
    let candidate;
    if (isShort) candidate = parts[0];
    else if (url.pathname === '/watch') candidate = url.searchParams.get('v') ?? undefined;
    else if (['embed', 'shorts', 'live'].includes(parts[0])) candidate = parts[1];
    else if (parts[0] === 'playlist') candidate = undefined;

    const videoId = candidate && YOUTUBE_ID.test(candidate) ? candidate : undefined;
    const rawStart = url.searchParams.get('t') ?? url.searchParams.get('start') ?? url.hash.match(/(?:^#|[&#])t=([^&]+)/)?.[1];
    const start = parseTime(rawStart ?? undefined);
    const playlistId = url.searchParams.get('list') ?? undefined;
    return {videoId, start, playlistId};
  } catch {
    return {videoId: undefined, start: undefined, playlistId: undefined};
  }
}

/** @param {string | number | undefined} value */
export function toYouTubeSeconds(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.floor(value);
  return parseTime(value);
}

/** @param {string | number | undefined} value */
export function formatYouTubeTime(value) {
  const seconds = toYouTubeSeconds(value);
  if (seconds == null) return undefined;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours) return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

/** @param {string} input */
export function normalizeYouTubeUrl(input) {
  const parsed = parseYouTubeUrl(input);
  if (!parsed.videoId && !parsed.playlistId) return input.trim();
  const url = new URL(parsed.videoId ? `https://www.youtube.com/watch?v=${parsed.videoId}` : 'https://www.youtube.com/playlist');
  if (parsed.playlistId) url.searchParams.set('list', parsed.playlistId);
  if (parsed.start != null) url.searchParams.set('t', String(parsed.start));
  return url.toString();
}
