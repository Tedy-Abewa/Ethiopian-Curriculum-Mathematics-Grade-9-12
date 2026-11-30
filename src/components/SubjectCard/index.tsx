import Link from '@docusaurus/Link';
import type {CSSProperties, ReactElement} from 'react';
import type {Subject} from '@site/src/data/subjects';
import {getSubjectMetrics} from '@site/src/data/subjectStats';
import type {ProgressData} from '@site/src/context/ProgressContext';
import styles from './styles.module.css';

type Props = {
  subject: Subject;
  progress: ProgressData;
  to?: string;
  gradeId?: string;
};

type SubjectStyle = CSSProperties & {
  '--subject-accent': string;
  '--subject-soft': string;
};

export default function SubjectCard({subject, progress, to, gradeId}: Props): ReactElement {
  const metrics = getSubjectMetrics(subject.id, progress, gradeId);
  const style: SubjectStyle = {
    '--subject-accent': subject.accentColor,
    '--subject-soft': subject.softBackgroundColor,
  };
  const hours = (metrics.estimatedMinutes / 60).toFixed(1);

  return (
    <article className={styles.card} style={style}>
      <header className={styles.header}>
        <span className={styles.icon} aria-hidden="true">
          {subject.icon}
        </span>
        <svg
          className={styles.ring}
          viewBox="0 0 52 52"
          role="img"
          aria-label={`${metrics.percentComplete}% ${subject.name} topics mastered`}>
          <circle className={styles.track} cx="26" cy="26" r="22" />
          <circle
            className={styles.value}
            cx="26"
            cy="26"
            r="22"
            strokeDasharray={`${2 * Math.PI * 22} ${2 * Math.PI * 22}`}
            strokeDashoffset={`${2 * Math.PI * 22 * (1 - metrics.percentComplete / 100)}`}
          />
          <text x="26" y="27" textAnchor="middle" dominantBaseline="middle">
            {metrics.percentComplete}%
          </text>
        </svg>
      </header>
      <h3>{subject.name}</h3>
      <p className={styles.description}>{subject.description}</p>
      <p className={styles.meta}>
        {metrics.topicCount} {metrics.topicCount === 1 ? 'topic' : 'topics'} ·{' '}
        {hours} estimated hours
      </p>
      <Link className="button button--secondary" to={to ?? `/subjects/${subject.id}`}>
        Explore {subject.name}
      </Link>
    </article>
  );
}
