import {useEffect, useState, type FormEvent, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import {useLearningTools} from '@site/src/context/LearningToolsContext';
import styles from './styles.module.css';

type FollowAlongNotesProps = {
  topicId: string;
};

export default function FollowAlongNotes({
  topicId,
}: FollowAlongNotesProps): ReactElement {
  const {data, ready, storageError, saveTopicNotes} = useLearningTools();
  const savedNotes = data.notesByTopic[topicId] ?? '';
  const [draft, setDraft] = useState(savedNotes);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraft(savedNotes);
    setMessage(null);
  }, [savedNotes, topicId]);

  function saveNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = saveTopicNotes(topicId, draft);
    setMessage(
      result.ok === false
        ? result.message
        : 'Notes saved in this browser.',
    );
  }

  return (
    <section className={styles.notes} aria-labelledby={`${topicId}-personal-notes`}>
      <h3 id={`${topicId}-personal-notes`}>Your follow-along notes</h3>
      <p>Write down a question, key idea, or reminder for this topic.</p>
      {ready ? (
        <form onSubmit={saveNotes}>
          <label htmlFor={`${topicId}-notes`}>Your notes (private to this browser)</label>
          <textarea
            id={`${topicId}-notes`}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setMessage(null);
            }}
            rows={5}
          />
          <button className="button button--secondary" type="submit">
            Save notes
          </button>
        </form>
      ) : (
        <p role="status">Loading your saved notes…</p>
      )}
      {message && (
        <ExerciseFeedback kind={message.startsWith('Notes saved') ? 'success' : 'caution'}>
          {message}
        </ExerciseFeedback>
      )}
      {!message && storageError && (
        <ExerciseFeedback kind="caution">{storageError}</ExerciseFeedback>
      )}
    </section>
  );
}
