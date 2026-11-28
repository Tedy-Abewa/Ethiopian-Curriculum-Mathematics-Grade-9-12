import {useState, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import {useProfile} from '@site/src/context/ProfileContext';
import {TOPICS} from '@site/src/data/topics';
import {SITE_CONFIG} from '@site/src/constants/site';
import styles from './styles.module.css';

type ReportProblemProps = {
  topicId: string;
  section: 'notes' | 'videos' | 'practice' | 'mini-quiz';
  contentTitle?: string;
};

const SECTION_LABELS: Record<ReportProblemProps['section'], string> = {
  notes: 'Study notes',
  videos: 'Video',
  practice: 'Practice exercise',
  'mini-quiz': 'Mini quiz',
};

export default function ReportProblem({
  topicId,
  section,
  contentTitle,
}: ReportProblemProps): ReactElement {
  const {addReport} = useProfile();
  const [message, setMessage] = useState<string | null>(null);
  const topic = TOPICS.find((item) => item.id === topicId);
  const topicTitle = topic?.title ?? topicId;
  const sectionLabel = SECTION_LABELS[section];
  const title = `Content issue: ${topicTitle} - ${sectionLabel}`;
  const body = [
    `Topic: ${topicTitle}`,
    `Topic ID: ${topicId}`,
    `Section: ${sectionLabel}`,
    contentTitle ? `Item: ${contentTitle}` : null,
    '',
    'Describe the issue and what should be corrected:',
  ]
    .filter((line): line is string => line !== null)
    .join('\n');
  const issueUrl = `${SITE_CONFIG.repositoryUrl}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;

  function recordReport() {
    const result = addReport({title, url: issueUrl});
    setMessage(
      result.ok
        ? 'This pre-filled issue link was saved in your browser.'
        : result.message,
    );
  }

  return (
    <>
      <p className={styles.wrapper}>
        <a
          className={styles.link}
          href={issueUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={recordReport}>
          Report a problem
          <span className={styles.srOnly}>(opens GitHub in a new tab)</span>
        </a>
      </p>
      {message && (
        <ExerciseFeedback kind="info">{message}</ExerciseFeedback>
      )}
    </>
  );
}
