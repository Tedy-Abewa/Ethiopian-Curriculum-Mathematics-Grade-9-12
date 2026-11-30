import {useEffect, useId, useRef, useState, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import ReportProblem from '@site/src/components/ReportProblem';
import {useProfile} from '@site/src/context/ProfileContext';
import {CHANNEL} from '@site/src/data/channel';
import {formatYouTubeTime, parseYouTubeUrl, toYouTubeSeconds} from '@site/src/data/parseYouTubeUrl.mjs';
import {playerStarted, registerPlayer, reservePlayerActivation, unregisterPlayer} from '@site/src/data/youtubePlayerCoordinator.mjs';
import {resolveVideo, type MadeForKids} from '@site/src/data/videoRegistry';
import styles from './styles.module.css';

type WatchCardProps = {
  video?: string;
  id?: string;
  url?: string;
  label?: string;
  start?: string | number;
  end?: string | number;
  layout?: 'full' | 'compact';
  topicId?: string;
  nodeId?: string;
  anchorId?: string;
};

type YouTubePlayerEvent = {data: number};
type YouTubePlayer = {destroy: () => void; pauseVideo: () => void};
type YouTubeIframeAPI = {
  PlayerState: {PLAYING: number; ENDED: number};
  Player: new (element: HTMLIFrameElement, options: {events: {onStateChange: (event: YouTubePlayerEvent) => void}}) => YouTubePlayer;
};

declare global {
  interface Window {
    YT?: YouTubeIframeAPI;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApiPromise: Promise<YouTubeIframeAPI> | undefined;
const validVideoId = (value: string) => /^[A-Za-z0-9_-]{11}$/.test(value);

function loadYouTubeIframeApi(): Promise<YouTubeIframeAPI> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {previousReady?.();} finally {
        if (window.YT?.Player) resolve(window.YT);
        else reject(new Error('The YouTube IFrame Player API did not initialize.'));
      }
    };
    const existingScript = document.querySelector<HTMLScriptElement>('script[data-study-space-youtube-api]');
    if (existingScript) {
      existingScript.addEventListener('error', () => reject(new Error('The YouTube IFrame Player API could not load.')), {once: true});
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.dataset.studySpaceYoutubeApi = 'true';
    script.onerror = () => reject(new Error('The YouTube IFrame Player API could not load.'));
    document.head.appendChild(script);
  });
  return youtubeApiPromise;
}

export default function WatchCard({video, id, url, label, start, end, layout = 'full', topicId, nodeId, anchorId}: WatchCardProps): ReactElement {
  const registered = video ? resolveVideo(video) : undefined;
  const parsed = url ? parseYouTubeUrl(url) : {};
  const videoId = registered?.videoId || id || parsed.videoId || '';
  const playlistId = registered?.playlistId ?? parsed.playlistId;
  const hasVideoId = validVideoId(videoId);
  const playable = hasVideoId || Boolean(playlistId);
  const unavailable = registered?.status === 'unavailable';
  const madeForKids: MadeForKids = registered?.madeForKids ?? 'unknown';
  const canTrack = madeForKids === 'false' && hasVideoId && !unavailable;
  const displayLabel = label ?? registered?.label ?? (hasVideoId ? 'YouTube lesson' : 'YouTube video');
  const startValue = start ?? registered?.start ?? parsed.start;
  const endValue = end ?? registered?.end;
  const startSeconds = toYouTubeSeconds(startValue);
  const endSeconds = toYouTubeSeconds(endValue);
  const startLabel = formatYouTubeTime(startValue);
  const sourceUrl = url ?? registered?.url;
  const youtubeUrl = sourceUrl || (hasVideoId
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
    : playlistId
      ? `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(displayLabel)}`);
  const reportNodeId = nodeId ?? topicId ?? registered?.nodes[0];
  const generatedAnchorId = `watch-card-${useId().replaceAll(':', '')}`;
  const [playerLoaded, setPlayerLoaded] = useState(false);
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const activationRef = useRef(0);
  const {profile, recordVideoProgress, markVideoPromptSeen, hasSeenVideoPrompt} = useProfile();

  useEffect(() => {
    if (!playerLoaded || !iframeRef.current) return;
    let active = true;
    const activation = activationRef.current;
    void loadYouTubeIframeApi()
      .then((api) => {
        if (!active || !iframeRef.current) return;
        let instance: YouTubePlayer | null = null;
        instance = new api.Player(iframeRef.current, {
          events: {
            onStateChange: (event) => {
              if (!active || !instance) return;
              if (event.data === api.PlayerState.PLAYING) {
                // This transient event coordinates playback only. Profile
                // progress is written below only for confirmed non-kids videos.
                playerStarted(instance);
                if (!canTrack) return;
                const result = recordVideoProgress(videoId, 'partly');
                if (!result.ok) setTrackingError(result.message);
              } else if (event.data === api.PlayerState.ENDED) {
                if (!canTrack) return;
                const result = recordVideoProgress(videoId, 'finished');
                if (!result.ok) setTrackingError(result.message);
                if (!hasSeenVideoPrompt(videoId)) {
                  const promptResult = markVideoPromptSeen(videoId);
                  if (promptResult.ok) setEnded(true);
                  else setTrackingError(promptResult.message);
                }
              }
            },
          },
        });
        playerRef.current = instance;
        registerPlayer(instance, activation);
      })
      .catch((error: unknown) => {
        if (active) setTrackingError(error instanceof Error
          ? 'The video is available, but watch status could not be measured in this browser.'
          : 'Watch status could not be measured in this browser.');
      });
    return () => {
      active = false;
      if (playerRef.current) unregisterPlayer(playerRef.current);
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [playerLoaded, canTrack, videoId, recordVideoProgress, markVideoPromptSeen, hasSeenVideoPrompt]);

  function playerUrl() {
    const path = hasVideoId ? encodeURIComponent(videoId) : 'videoseries';
    const parameters = new URLSearchParams({playsinline: '1'});
    parameters.set('enablejsapi', '1');
    if (playlistId) parameters.set('list', playlistId);
    if (startSeconds != null) parameters.set('start', String(startSeconds));
    if (endSeconds != null && (startSeconds == null || endSeconds > startSeconds)) parameters.set('end', String(endSeconds));
    if (typeof window !== 'undefined') parameters.set('origin', window.location.origin);
    return `https://www.youtube-nocookie.com/embed/${path}?${parameters.toString()}`;
  }

  function loadPlayer() {
    activationRef.current = reservePlayerActivation();
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('study-space:youtube-player-open'));
    setPlayerLoaded(true);
  }

  const videoIdentity = hasVideoId ? `video:${videoId}` : playlistId ? `playlist:${playlistId}` : video ? `key:${video}` : '';
  const cardClassName = [styles.card, layout === 'compact' ? styles.compact : ''].filter(Boolean).join(' ');

  return <section id={anchorId ?? generatedAnchorId} className={cardClassName} aria-label={`Video: ${displayLabel}`} data-inline-watch-card="true" data-video-identity={videoIdentity || undefined} data-video-key={video || undefined}>
    <h3 className={styles.title}>{displayLabel}</h3>
    <div className={styles.media}>
      {unavailable ? <div className={styles.unavailable} role="status">
        <strong>This video is not available right now</strong>
        <span>The author can replace this link when a new upload is available.</span>
      </div> : playerLoaded && playable ? <div className={styles.player}>
        <iframe ref={iframeRef} src={playerUrl()} title={displayLabel} allow="encrypted-media; picture-in-picture; web-share" allowFullScreen loading="lazy" />
      </div> : playable ? <button className={styles.thumbnailButton} type="button" onClick={loadPlayer} aria-label={`Load YouTube player for ${displayLabel}`}>
        {hasVideoId && !thumbnailFailed ? <img className={styles.thumbnail} src={`https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`} alt={`Video thumbnail: ${displayLabel}`} loading="lazy" onError={() => setThumbnailFailed(true)} /> : <span className={styles.thumbnailFallback}>{playlistId ? 'YouTube playlist' : 'Thumbnail unavailable. Select to load the video.'}</span>}
        <span className={styles.playIcon} aria-hidden="true">▶</span>
      </button> : <div className={styles.thumbnailFallback}>{registered?.status === 'unchecked' ? 'This video link has not been checked yet.' : 'Video preview is unavailable until a valid YouTube link is added.'}</div>}
    </div>
    <div className={styles.details}>
      <a className={styles.youtubeLink} href={youtubeUrl} target="_blank" rel="noopener noreferrer">
        {unavailable ? 'Open on YouTube' : 'Watch on YouTube'}<span className={styles.externalMark} aria-hidden="true">↗</span>
      </a>
      {startLabel && <p className={styles.clipStart}>Starts at {startLabel}{endValue ? ` · clip ends at ${formatYouTubeTime(endValue) ?? endValue}` : ''}</p>}
      {trackingError && <ExerciseFeedback kind="caution">{trackingError}</ExerciseFeedback>}
      {canTrack && profile.videoWatchStates[videoId] && <p className={styles.watchState}>Video status: {profile.videoWatchStates[videoId] === 'finished' ? 'finished' : 'partly watched'}. <span>Measured in this browser.</span></p>}
      {ended && canTrack && <aside className={styles.engagement} aria-label="Optional channel links">
        <p>{CHANNEL.likePrompt}</p>
        <a href={youtubeUrl} target="_blank" rel="noopener noreferrer">Like this video</a>
        <a href={CHANNEL.url} target="_blank" rel="noopener noreferrer">{CHANNEL.subscribePrompt} ({registered?.channel ?? CHANNEL.name})</a>
        <button className="button button--secondary" type="button" onClick={() => setEnded(false)}>Dismiss</button>
      </aside>}
      {reportNodeId && <ReportProblem topicId={reportNodeId} section="videos" contentTitle={displayLabel} />}
    </div>
  </section>;
}
