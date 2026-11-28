import {useEffect, useId, useState, type FormEvent, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import WatchCard from '@site/src/components/WatchCard';
import {
  getPredictionStorageId,
  useLearningTools,
} from '@site/src/context/LearningToolsContext';
import type {VideoDefinition} from '@site/src/constants/videos';
import styles from './styles.module.css';

type PredictThenWatchProps = VideoDefinition & {
  predictionId: string;
  prompt: string;
  suggestedAnswer: string;
};

export default function PredictThenWatch({
  id,
  label,
  topicId,
  start,
  end,
  madeForKids,
  predictionId,
  prompt,
  suggestedAnswer,
}: PredictThenWatchProps): ReactElement {
  const generatedId = useId();
  const responseId = `${generatedId}-prediction`;
  const storageId = getPredictionStorageId(topicId, predictionId);
  const {
    data,
    ready,
    savePredictionResponse,
    revealPrediction,
  } = useLearningTools();
  const prediction = data.predictions[storageId];
  const [response, setResponse] = useState(prediction?.response ?? '');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setResponse(prediction?.response ?? '');
  }, [prediction?.response, storageId]);

  function saveResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = savePredictionResponse(storageId, response);
    setMessage(
      result.ok === false
        ? result.message
        : 'Prediction saved in this browser.',
    );
  }

  function showSuggestedAnswer() {
    const result = revealPrediction(storageId);
    setMessage(
      result.ok === false
        ? result.message
        : 'Suggested answer revealed.',
    );
  }

  return (
    <section className={styles.section} aria-labelledby={`${generatedId}-title`}>
      <h3 id={`${generatedId}-title`}>Predict, then watch</h3>
      <p>{prompt}</p>
      {ready ? (
        <form className={styles.form} onSubmit={saveResponse}>
          <label htmlFor={responseId}>Your prediction (optional)</label>
          <textarea
            id={responseId}
            value={response}
            onChange={(event) => {
              setResponse(event.target.value);
              setMessage(null);
            }}
            rows={3}
          />
          <button className="button button--secondary" type="submit">
            Save prediction
          </button>
        </form>
      ) : (
        <p role="status">Loading your saved prediction…</p>
      )}
      {prediction?.revealed ? (
        <ExerciseFeedback kind="info">
          {'Suggested answer: ' + suggestedAnswer}
        </ExerciseFeedback>
      ) : (
        <button
          className="button button--secondary"
          type="button"
          onClick={showSuggestedAnswer}
          disabled={!ready}>
          Reveal a suggested answer
        </button>
      )}
      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}
      <p className={styles.optional}>
        You can watch the video whenever you are ready; answering or revealing
        the prediction is optional.
      </p>
      <WatchCard
        id={id}
        label={label}
        topicId={topicId}
        start={start}
        end={end}
        madeForKids={madeForKids}
      />
    </section>
  );
}
