import {useState, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import {useLearningTools} from '@site/src/context/LearningToolsContext';
import {localDateKey, REVISION_INTERVAL_DAYS} from '@site/src/context/LearningToolsContext';
import styles from './styles.module.css';

type SpacedRevisionProps = {
  topicId: string;
};

export default function SpacedRevision({
  topicId,
}: SpacedRevisionProps): ReactElement | null {
  const {data, ready, completeRevision} = useLearningTools();
  const [message, setMessage] = useState<{
    kind: 'success' | 'info' | 'caution';
    text: string;
  } | null>(null);
  const revision = data.revisions[topicId];

  if (!ready) {
    return null;
  }

  if (!revision) {
    return message ? (
      <section
        className={styles.revision}
        aria-labelledby={`${topicId}-revision`}>
        <h2 id={`${topicId}-revision`}>Spaced revision</h2>
        <ExerciseFeedback kind={message.kind}>{message.text}</ExerciseFeedback>
      </section>
    ) : null;
  }

  const isDue = revision.dueDate <= localDateKey(new Date());
  const nextInterval = REVISION_INTERVAL_DAYS[revision.step + 1];

  function recordReview(remembered: boolean) {
    const result = completeRevision(topicId, remembered);
    setMessage(
      result.ok === false
        ? {kind: 'caution', text: result.message}
        : {
            kind: 'info',
            text: remembered
              ? 'Review recorded in this browser.'
              : 'This topic is back on your review list for tomorrow.',
          },
    );
  }

  return (
    <section className={styles.revision} aria-labelledby={`${topicId}-revision`}>
      <h2 id={`${topicId}-revision`}>Spaced revision</h2>
      {isDue ? (
        <>
          <p>
            This topic is due for a quick review. Try to recall the key idea
            before opening your notes. You can still read, watch, or practise
            whenever you like.
          </p>
          <a className={styles.notesLink} href="#study-notes">
            Open study notes
          </a>
          <div className={styles.actions}>
            <button
              className="button button--primary"
              type="button"
              onClick={() => recordReview(true)}>
              I remembered
            </button>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => recordReview(false)}>
              I need another review
            </button>
          </div>
        </>
      ) : (
        <p>
          Your next review is scheduled for {revision.dueDate}. You can revisit
          the topic at any time.
        </p>
      )}
      {message && (
        <ExerciseFeedback kind={message.kind}>{message.text}</ExerciseFeedback>
      )}
      {isDue && nextInterval !== undefined && revision.step < 3 && (
        <p className={styles.note}>
          Remembered it? The next review is scheduled about {nextInterval}{' '}
          {nextInterval === 1 ? 'day' : 'days'} after this review.
        </p>
      )}
    </section>
  );
}
