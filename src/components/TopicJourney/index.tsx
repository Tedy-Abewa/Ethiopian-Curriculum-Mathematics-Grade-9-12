import {useEffect, useRef, useState, type ReactElement} from 'react';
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

          const sectionId = (entry.target as HTMLElement).id;
          if (sectionId === 'study-notes' || sectionId === 'videos') {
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
      const heading = document.getElementById(step.anchor);
      if (heading) {
        observer.observe(heading);
      }
    }

    return () => observer.disconnect();
  }, [
    ready,
    toolsReady,
    topicId,
    recordTopicOpened,
    recordJourneyMilestone,
    recordTopicStudied,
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
    <nav className={styles.journey} aria-label="Topic journey">
      <ol className={styles.steps}>
        {steps.map((step) => (
          <li key={step.key}>
            <a
              className={styles.step}
              data-complete={completed[step.key]}
              href={`#${step.anchor}`}
              aria-current={activeStep === step.key ? 'step' : undefined}>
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
                {step.label}
                {step.key === 'watch' && `: ${videoStatus}`}
              </span>
            </a>
          </li>
        ))}
      </ol>
      <p className={styles.note}>
        Video status is measured in this browser using the YouTube player. No section is locked.
      </p>
    </nav>
  );
}
