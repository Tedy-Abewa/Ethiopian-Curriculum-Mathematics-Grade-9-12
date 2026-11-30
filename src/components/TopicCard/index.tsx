import Link from '@docusaurus/Link';
import type {ReactElement} from 'react';
import type {CSSProperties} from 'react';
import {SUBJECTS} from '@site/src/data/subjects';
import type {Topic} from '@site/src/data/topics';
import type {TopicProgress} from '@site/src/context/ProgressContext';
import {useProfile} from '@site/src/context/ProfileContext';
import {videosForNodes} from '@site/src/data/videoRegistry';
import styles from './styles.module.css';

type TopicCardProps = {
  topic: Topic;
  progress?: TopicProgress;
  actionLabel?: string;
};

type SubjectStyle = CSSProperties & {
  '--subject-color': string;
  '--subject-soft': string;
};

function getProgressPercent(
  progress: TopicProgress | undefined,
  videoStates: Record<string, 'partly' | 'finished'>,
  topicId: string,
): number {
  if (!progress) {
    const topicVideos = videosForNodes([topicId]).filter((video) => video.madeForKids === 'false');
    return topicVideos.some((video) => videoStates[video.videoId]) ? 25 : 0;
  }

  const topicVideos = videosForNodes([topicId]).filter((video) => video.madeForKids === 'false');
  const completedMarkers = [
    progress.notesViewed,
    topicVideos.some((video) => videoStates[video.videoId]),
    progress.practiceAttempted,
    progress.status === 'mastered',
  ].filter(Boolean).length;
  return completedMarkers * 25;
}

function getStatusLabel(progress?: TopicProgress): string {
  if (!progress || progress.status === 'not-started') {
    return 'Not started';
  }
  return progress.status === 'mastered' ? 'Topic mastered' : 'In progress';
}

export default function TopicCard({
  topic,
  progress,
  actionLabel = 'Open topic',
}: TopicCardProps): ReactElement {
  const {profile} = useProfile();
  const subject = SUBJECTS.find((item) => item.id === topic.subject);
  const percent = getProgressPercent(
    progress,
    profile.videoWatchStates,
    topic.id,
  );
  const subjectStyle: SubjectStyle = {
    '--subject-color': subject?.accentColor ?? '#5946C7',
    '--subject-soft': subject?.softBackgroundColor ?? '#F1EEFF',
  };
  const draftLabel =
    process.env.NODE_ENV !== 'production' && topic.status !== 'published'
      ? topic.status === 'draft'
        ? 'Draft'
        : 'In review'
      : null;

  return (
    <article
      className={styles.card}
      style={subjectStyle}
      aria-labelledby={`${topic.id}-title`}>
      <header className={styles.cardHeader}>
        <span className={styles.subject}>{subject?.name ?? topic.subject}</span>
        <svg
          className={styles.ring}
          viewBox="0 0 52 52"
          role="img"
          aria-label={`${percent}% topic progress`}>
          <circle className={styles.ringTrack} cx="26" cy="26" r="22" />
          <circle
            className={styles.ringValue}
            cx="26"
            cy="26"
            r="22"
            strokeDasharray={`${2 * Math.PI * 22} ${2 * Math.PI * 22}`}
            strokeDashoffset={`${2 * Math.PI * 22 * (1 - percent / 100)}`}
          />
          <text x="26" y="27" textAnchor="middle" dominantBaseline="middle">
            {percent}%
          </text>
        </svg>
      </header>
      <h3 id={`${topic.id}-title`}>{topic.title}</h3>
      <p className={styles.summary}>{topic.summary}</p>
      {draftLabel && <p className={styles.draftLabel}>{draftLabel}</p>}
      <div className={styles.details}>
        <span>{topic.estimatedMinutes} min</span>
        <span>{getStatusLabel(progress)}</span>
      </div>
      <Link className={`button button--primary ${styles.openButton}`} to={topic.route}>
        {actionLabel}
      </Link>
    </article>
  );
}
