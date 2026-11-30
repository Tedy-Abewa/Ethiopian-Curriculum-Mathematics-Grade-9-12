import {useEffect, useRef, useState, type MouseEvent, type ReactElement} from 'react';
import {useLearningTools} from '@site/src/context/LearningToolsContext';
import {useProgress} from '@site/src/context/ProgressContext';
import {useProfile} from '@site/src/context/ProfileContext';
import {videosForNodes} from '@site/src/data/videoRegistry';
import styles from './styles.module.css';

type TopicJourneyProps = {
  topicId: string;
};

type JourneyStep = 'read' | 'watch' | 'practice' | 'master';

const steps: Array<{
  key: JourneyStep;
  label: string;
  anchor: string;
}> = [
  {key: 'read', label: 'Read', anchor: 'study-notes'},
  {key: 'watch', label: 'Watch', anchor: 'videos'},
  {key: 'practice', label: 'Practise', anchor: 'practice'},
  {key: 'master', label: 'Master', anchor: 'mini-quiz'},
];

export default function TopicJourney({
  topicId,
}: TopicJourneyProps): ReactElement {
  const {
    progress,
    ready,
    recordTopicOpened,
    recordJourneyMilestone,
    recordStudyTime,
  } = useProgress();
  const {profile} = useProfile();
  const {ready: toolsReady, recordTopicStudied} = useLearningTools();
  const [activeStep, setActiveStep] = useState<JourneyStep>('read');
  const [inlineVideoCount, setInlineVideoCount] = useState(0);
  const [playerOpen, setPlayerOpen] = useState(false);
  const observedSections = useRef(new Set<string>());
  const topicProgress = progress.topics[topicId];
  const topicVideoIds = videosForNodes([topicId])
    .filter((video) => video.madeForKids === 'false' && /^[A-Za-z0-9_-]{11}$/.test(video.videoId))
    .map((video) => video.videoId);
  const videoStatus = topicVideoIds.some(
    (videoId) => profile.videoWatchStates[videoId] === 'finished',
  )
    ? 'finished'
    : topicVideoIds.some((videoId) => profile.videoWatchStates[videoId] === 'partly')
      ? 'partly'
      : 'not started';

  useEffect(() => {
    const updateCount = () => setInlineVideoCount(document.querySelectorAll('[data-inline-watch-card="true"]').length);
    updateCount();
    const mutationObserver = new MutationObserver(updateCount);
    mutationObserver.observe(document.body, {childList: true, subtree: true});
    const playerOpened = () => setPlayerOpen(true);
    window.addEventListener('study-space:youtube-player-open', playerOpened);
    return () => {
      mutationObserver.disconnect();
      window.removeEventListener('study-space:youtube-player-open', playerOpened);
    };
  }, []);

  useEffect(() => {
    if (!ready || !toolsReady) {
      return;
    }

    recordTopicOpened(topicId);
    if (typeof IntersectionObserver === 'undefined') {
      recordJourneyMilestone(topicId, 'read');
      recordTopicStudied(topicId);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            return;
          }

          const target = entry.target as HTMLElement;
          const sectionId = target.id;
          if (sectionId === 'study-notes' || target.matches('[data-inline-watch-card="true"]') || sectionId === 'videos') {
            const milestone = sectionId === 'study-notes' ? 'read' : 'watch';
            setActiveStep(milestone);
            if (
              sectionId === 'study-notes' &&
              !observedSections.current.has(sectionId)
            ) {
              observedSections.current.add(sectionId);
              recordJourneyMilestone(topicId, 'read');
              recordTopicStudied(topicId);
            }
          } else if (sectionId === 'practice') {
            setActiveStep('practice');
          } else if (sectionId === 'mini-quiz') {
            setActiveStep('master');
          }
        });
      },
      {threshold: 0.1},
    );

    for (const step of steps) {
      if (step.key === 'watch') {
        const cards = document.querySelectorAll<HTMLElement>('[data-inline-watch-card="true"]');
        if (cards.length) cards.forEach((card) => observer.observe(card));
        else {
          const fallback = document.getElementById(step.anchor);
          if (fallback) observer.observe(fallback);
        }
        continue;
      }
      const heading = document.getElementById(step.anchor);
      if (heading) observer.observe(heading);
    }

    return () => observer.disconnect();
  }, [
    ready,
    toolsReady,
    topicId,
    recordTopicOpened,
    recordJourneyMilestone,
    recordTopicStudied,
    inlineVideoCount,
  ]);

  useEffect(() => {
    let active = document.visibilityState === 'visible';
    let lastTick = Date.now();
    let unflushedSeconds = 0;
    const flush = (force: boolean) => {
      const now = Date.now();
      if (active && activeStep !== 'watch') {
        unflushedSeconds += Math.floor((now - lastTick) / 1000);
      }
      lastTick = now;
      if (unflushedSeconds >= 15 || (force && unflushedSeconds > 0)) {
        recordStudyTime(topicId, unflushedSeconds);
        unflushedSeconds = 0;
      }
    };
    const interval = window.setInterval(() => flush(false), 15000);
    const visibilityChange = () => {
      flush(true);
      active = document.visibilityState === 'visible';
      lastTick = Date.now();
    };
    const pageHide = () => flush(true);
    document.addEventListener('visibilitychange', visibilityChange);
    window.addEventListener('pagehide', pageHide);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', visibilityChange);
      window.removeEventListener('pagehide', pageHide);
      flush(true);
    };
  }, [activeStep, topicId, recordStudyTime]);

  const completed: Record<JourneyStep, boolean> = {
    read: topicProgress?.notesViewed ?? false,
    watch: videoStatus === 'finished',
    practice: topicProgress?.practiceAttempted ?? false,
    master: topicProgress?.status === 'mastered',
  };

  return (
    <nav className={`${styles.journey} ${playerOpen ? styles.playerOpen : ''}`} aria-label="Topic journey">
      <ol className={styles.steps}>
        {steps.map((step) => (
          <li key={step.key}>
            <a
              className={styles.step}
              data-complete={completed[step.key]}
              href={`#${step.anchor}`}
              aria-current={activeStep === step.key ? 'step' : undefined}
              aria-label={step.key === 'watch' ? `Watch: ${inlineVideoCount} inline video${inlineVideoCount === 1 ? '' : 's'}, ${videoStatus}` : undefined}
              onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                if (step.key !== 'watch') return;
                const target = document.querySelector<HTMLElement>('[data-inline-watch-card="true"]') ?? document.getElementById(step.anchor);
                if (!target) return;
                event.preventDefault();
                target.scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
              }}>
              <span className={styles.marker} aria-hidden="true">
                {step.key === 'watch' && videoStatus === 'partly'
                  ? '◐'
                  : completed[step.key]
                    ? '✓'
                    : step.key === activeStep
                      ? '•'
                      : ''}
              </span>
              <span>
                {step.label}{step.key === 'watch' && inlineVideoCount > 0 && ` (${inlineVideoCount})`}
                {step.key === 'watch' && `: ${videoStatus}`}
              </span>
            </a>
          </li>
        ))}
      </ol>
      <p className={styles.note}>
        {inlineVideoCount} inline video{inlineVideoCount === 1 ? '' : 's'} on this page. Video status is measured only for videos confirmed not Made for Kids; no section is locked.
      </p>
    </nav>
  );
}
