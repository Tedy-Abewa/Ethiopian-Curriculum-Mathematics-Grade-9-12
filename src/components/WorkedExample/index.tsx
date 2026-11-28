import {useState, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import RescueClips from '@site/src/components/RescueClips';
import ReportProblem from '@site/src/components/ReportProblem';
import {useProgress} from '@site/src/context/ProgressContext';
import styles from './styles.module.css';

export type WorkedExampleStep = {
  title?: string;
  text: string;
};

type WorkedExampleProps = {
  id: string;
  topicId: string;
  title: string;
  steps: WorkedExampleStep[];
};

export default function WorkedExample({
  id,
  topicId,
  title,
  steps,
}: WorkedExampleProps): ReactElement {
  const {addWeakSpot} = useProgress();
  const [visibleSteps, setVisibleSteps] = useState(0);
  const [selfAssessment, setSelfAssessment] = useState<
    'understood' | 'weak-spot' | 'storage-error' | null
  >(null);
  const [assessmentMessage, setAssessmentMessage] = useState('');
  const allStepsVisible = visibleSteps >= steps.length;

  function markUnderstood() {
    setSelfAssessment('understood');
    setAssessmentMessage('Marked as understood.');
  }

  function markAsWeakSpot() {
    const result = addWeakSpot({
      id,
      topicId,
      title,
      markedAt: new Date().toISOString(),
    });

    if (result.ok === false) {
      setSelfAssessment('storage-error');
      setAssessmentMessage(result.message);
      return;
    }

    setSelfAssessment('weak-spot');
    setAssessmentMessage(
      result.alreadySaved
        ? 'This example is already in your weak spots.'
        : 'Added to your weak spots in this browser.',
    );
  }

  return (
    <section className={styles.example} aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>{title}</h3>
      <div className={styles.steps} aria-live="polite">
        {visibleSteps === 0 ? (
          <p>The worked steps are hidden. Select “Next step” to begin.</p>
        ) : (
          <ol>
            {steps.slice(0, visibleSteps).map((step, index) => (
              <li key={`${id}-step-${index + 1}`}>
                {step.title && <strong>{step.title}</strong>}
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className={styles.actions} aria-label="Worked example navigation">
        <button
          className="button button--secondary"
          type="button"
          onClick={() => setVisibleSteps((current) => Math.max(0, current - 1))}
          disabled={visibleSteps === 0}>
          Back
        </button>
        <button
          className="button button--primary"
          type="button"
          onClick={() =>
            setVisibleSteps((current) => Math.min(steps.length, current + 1))
          }
          disabled={allStepsVisible}>
          Next step
        </button>
        <button
          className="button button--secondary"
          type="button"
          onClick={() => setVisibleSteps(steps.length)}
          disabled={allStepsVisible}>
          Show all
        </button>
      </div>
      <div className={styles.assessment}>
        <p>How did that example feel?</p>
        <div className={styles.actions}>
          <button
            className="button button--secondary"
            type="button"
            onClick={markUnderstood}>
            I got it
          </button>
          <button
            className="button button--secondary"
            type="button"
            onClick={markAsWeakSpot}>
            I didn&apos;t
          </button>
        </div>
      </div>
      {selfAssessment === 'understood' && (
        <ExerciseFeedback kind="success">{assessmentMessage}</ExerciseFeedback>
      )}
      {selfAssessment === 'weak-spot' && (
        <>
          <ExerciseFeedback kind="info">{assessmentMessage}</ExerciseFeedback>
          <RescueClips topicId={topicId} />
        </>
      )}
      {selfAssessment === 'storage-error' && (
        <ExerciseFeedback kind="caution">{assessmentMessage}</ExerciseFeedback>
      )}
      <ReportProblem
        topicId={topicId}
        section="practice"
        contentTitle={title}
      />
    </section>
  );
}
