import {useEffect, useRef, useState, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import ReportProblem from '@site/src/components/ReportProblem';
import {useProfile} from '@site/src/context/ProfileContext';
import {SITE_CONFIG} from '@site/src/constants/site';
import styles from './styles.module.css';

type WatchCardProps = {
  id: string;
  label: string;
  start?: string;
  end?: string;
  madeForKids: boolean;
  topicId: string;
};

type YouTubePlayerEvent = {
  data: number;
};

type YouTubePlayer = {
  destroy: () => void;
};

type YouTubeIframeAPI = {
  PlayerState: {PLAYING: number; ENDED: number};
  Player: new (
    element: HTMLIFrameElement,
    options: {
      events: {
        onStateChange: (event: YouTubePlayerEvent) => void;
      };
    },
  ) => YouTubePlayer;
};

declare global {
  interface Window {
    YT?: YouTubeIframeAPI;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApiPromise: Promise<YouTubeIframeAPI> | undefined;

function isValidVideoId(id: string): boolean {
  return /^[A-Za-z0-9_-]{11}$/.test(id);
}

function loadYouTubeIframeApi(): Promise<YouTubeIframeAPI> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (youtubeApiPromise) {
    return youtubeApiPromise;
  }

  youtubeApiPromise = new Promise((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {
        previousReady?.();
      } finally {
        if (window.YT?.Player) {
          resolve(window.YT);
        } else {
          reject(new Error('The YouTube IFrame Player API did not initialize.'));
        }
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-study-space-youtube-api]',
    );
    if (existingScript) {
      existingScript.addEventListener(
        'error',
        () => reject(new Error('The YouTube IFrame Player API could not load.')),
        {once: true},
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.dataset.studySpaceYoutubeApi = 'true';
    script.onerror = () =>
      reject(new Error('The YouTube IFrame Player API could not load.'));
    document.head.appendChild(script);
  });
  return youtubeApiPromise;
}

function parseTimestamp(timestamp?: string): number | undefined {
  if (!timestamp) {
    return undefined;
  }

  const parts = timestamp.split(':');
  if (
    parts.length > 3 ||
    parts.some((part) => !/^\d+$/.test(part)) ||
    parts.slice(1).some((part) => Number(part) > 59)
  ) {
    return undefined;
  }

  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

export default function WatchCard({
  id,
  label,
  start,
  end,
  madeForKids,
  topicId,
}: WatchCardProps): ReactElement {
  const [playerLoaded, setPlayerLoaded] = useState(false);
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const {
    profile,
    recordVideoProgress,
    markVideoPromptSeen,
    hasSeenVideoPrompt,
  } = useProfile();
  const validVideoId = isValidVideoId(id);
  const youtubeUrl = validVideoId
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(label)}`;
  const startSeconds = parseTimestamp(start);
  const endSeconds = parseTimestamp(end);

  function loadPlayer() {
    setPlayerLoaded(true);
  }

  useEffect(() => {
    if (!playerLoaded || !validVideoId || madeForKids || !iframeRef.current) {
      return;
    }
    let active = true;
    void loadYouTubeIframeApi()
      .then((api) => {
        if (!active || !iframeRef.current) {
          return;
        }
        playerRef.current = new api.Player(iframeRef.current, {
          events: {
            onStateChange: (event) => {
              if (!active) {
                return;
              }
              if (event.data === api.PlayerState.PLAYING) {
                const result = recordVideoProgress(id, 'partly');
                if (!result.ok) {
                  setTrackingError(result.message);
                }
              } else if (event.data === api.PlayerState.ENDED) {
                const result = recordVideoProgress(id, 'finished');
                if (!result.ok) {
                  setTrackingError(result.message);
                }
                if (!hasSeenVideoPrompt(id)) {
                  const promptResult = markVideoPromptSeen(id);
                  if (promptResult.ok) {
                    setEnded(true);
                  } else {
                    setTrackingError(promptResult.message);
                  }
                }
              }
            },
          },
        });
      })
      .catch((error: unknown) => {
        if (active) {
          setTrackingError(
            error instanceof Error
              ? 'The video is available, but watch status could not be measured in this browser.'
              : 'Watch status could not be measured in this browser.',
          );
        }
      });

    return () => {
      active = false;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [
    playerLoaded,
    validVideoId,
    madeForKids,
    id,
    recordVideoProgress,
    markVideoPromptSeen,
    hasSeenVideoPrompt,
  ]);

  function dismissPrompt() {
    setEnded(false);
  }

  function playerUrl(): string {
    const parameters = new URLSearchParams({enablejsapi: '1', playsinline: '1'});
    if (startSeconds !== undefined) {
      parameters.set('start', String(startSeconds));
    }
    if (
      endSeconds !== undefined &&
      (startSeconds === undefined || endSeconds > startSeconds)
    ) {
      parameters.set('end', String(endSeconds));
    }
    if (typeof window !== 'undefined') {
      parameters.set('origin', window.location.origin);
    }

    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${parameters.toString()}`;
  }

  return (
    <section className={styles.card} aria-label={`Video: ${label}`}>
      <h3 className={styles.title}>{label}</h3>
      {playerLoaded && validVideoId ? (
        <div className={styles.player}>
          <iframe
            ref={iframeRef}
            src={playerUrl()}
            title={label}
            allow="encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
          />
        </div>
      ) : validVideoId ? (
        <button
          className={styles.thumbnailButton}
          type="button"
          onClick={loadPlayer}
          aria-label={`Load YouTube player for ${label}`}>
          {thumbnailFailed ? (
            <span className={styles.thumbnailFallback}>
              Thumbnail unavailable. Select to load the video.
            </span>
          ) : (
            <img
              className={styles.thumbnail}
              src={`https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`}
              alt={`Video thumbnail: ${label}`}
              loading="lazy"
              onError={() => setThumbnailFailed(true)}
            />
          )}
          <span className={styles.playIcon} aria-hidden="true">
            ▶
          </span>
        </button>
      ) : (
        <div className={styles.thumbnailFallback}>
          Video preview is unavailable until a valid YouTube video ID is added.
        </div>
      )}
      <a
        className={styles.youtubeLink}
        href={youtubeUrl}
        target="_blank"
        rel="noopener noreferrer">
        Watch on YouTube
        <span className={styles.externalMark} aria-hidden="true">
          ↗
        </span>
      </a>
      {trackingError && (
        <ExerciseFeedback kind="caution">{trackingError}</ExerciseFeedback>
      )}
      {!madeForKids && profile.videoWatchStates[id] && (
        <p className={styles.watchState}>
          Video status: {profile.videoWatchStates[id] === 'finished' ? 'finished' : 'partly watched'}.
          <span> Measured in this browser.</span>
        </p>
      )}
      {ended && !madeForKids && (
        <aside className={styles.engagement} aria-labelledby={`${id}-engagement`}>
          <h4 id={`${id}-engagement`}>Video finished</h4>
          <p>
            If you found this helpful, you can choose to like the video or visit
            the channel. The site will not take either action for you.
          </p>
          <div className={styles.engagementLinks}>
            <a href={youtubeUrl} target="_blank" rel="noopener noreferrer">
              Like this video on YouTube
            </a>
            <a
              href={SITE_CONFIG.youtubeChannelUrl}
              target="_blank"
              rel="noopener noreferrer">
              Visit the YouTube channel
            </a>
          </div>
          <button
            className="button button--secondary"
            type="button"
            onClick={dismissPrompt}>
            Dismiss for today
          </button>
        </aside>
      )}
      <ReportProblem
        topicId={topicId}
        section="videos"
        contentTitle={label}
      />
    </section>
  );
}
