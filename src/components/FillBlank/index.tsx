import {useId, useState, type FormEvent, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import RescueClips from '@site/src/components/RescueClips';
import ReportProblem from '@site/src/components/ReportProblem';
import {useLearningTools} from '@site/src/context/LearningToolsContext';
import {useProgress} from '@site/src/context/ProgressContext';
import styles from './styles.module.css';

export type FillBlankItem = {
  label: string;
  acceptedAnswers: string[];
  hint: string;
  explanation: string;
};

type BlankResult = {
  correct: boolean;
  message: string;
};

type FillBlankProps = {
  id: string;
  topicId: string;
  prompt: string;
  blanks: FillBlankItem[];
  caseSensitive?: boolean;
};

function normalizeAnswer(answer: string, caseSensitive: boolean): string {
  const trimmed = answer.trim();
  return caseSensitive ? trimmed : trimmed.toLowerCase();
}

export default function FillBlank({
  id,
  topicId,
  prompt,
  blanks,
  caseSensitive = false,
}: FillBlankProps): ReactElement {
  const {recordExerciseResult} = useProgress();
  const {recordTopicStudied} = useLearningTools();
  const generatedId = useId();
  const exerciseId = id || generatedId;
  const [values, setValues] = useState<string[]>(() => blanks.map(() => ''));
  const [wrongAttempts, setWrongAttempts] = useState<number[]>(() =>
    blanks.map(() => 0),
  );
  const [results, setResults] = useState<(BlankResult | null)[]>(() =>
    blanks.map(() => null),
  );
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [answersVisible, setAnswersVisible] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);

  function checkAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const activityResult = recordTopicStudied(topicId);
    setActivityError(
      activityResult.ok === false ? activityResult.message : null,
    );

    const nextResults = blanks.map((blank, index) => {
      const answer = normalizeAnswer(values[index] ?? '', caseSensitive);
      const correct = blank.acceptedAnswers.some(
        (acceptedAnswer) =>
          normalizeAnswer(acceptedAnswer, caseSensitive) === answer,
      );

      return {
        correct,
        message: correct
          ? 'Correct.'
          : wrongAttempts[index] === 0
            ? `Hint: ${blank.hint}`
            : `Explanation: ${blank.explanation}`,
      };
    });

    setResults(nextResults);
    nextResults.forEach((result, index) => {
      recordExerciseResult(topicId, `${id}:blank-${index + 1}`, result.correct);
    });
    setWrongAttempts((previous) =>
      previous.map((attempts, index) =>
        nextResults[index]?.correct ? attempts : attempts + 1,
      ),
    );
    setSubmittedOnce(true);
    setAnswersVisible(false);
  }

  function retry() {
    setValues(blanks.map(() => ''));
    setResults(blanks.map(() => null));
    setAnswersVisible(false);
  }

  return (
    <section className={styles.exercise} aria-labelledby={`${exerciseId}-title`}>
      <h3 id={`${exerciseId}-title`}>Fill in the blanks</h3>
      <p>{prompt}</p>
      <form onSubmit={checkAnswers}>
        <ol className={styles.blankList}>
          {blanks.map((blank, index) => {
            const result = results[index];
            const inputId = `${exerciseId}-blank-${index + 1}`;

            return (
              <li className={styles.blankItem} key={`${blank.label}-${index}`}>
                <label htmlFor={inputId}>{blank.label}</label>
                <input
                  id={inputId}
                  type="text"
                  autoComplete="off"
                  value={values[index] ?? ''}
                  aria-describedby={result ? `${inputId}-feedback` : undefined}
                  onChange={(event) => {
                    const nextValues = [...values];
                    nextValues[index] = event.target.value;
                    setValues(nextValues);
                    setResults((previous) =>
                      previous.map((item, resultIndex) =>
                        resultIndex === index ? null : item,
                      ),
                    );
                  }}
                />
                {result && (
                  <div id={`${inputId}-feedback`}>
                    <ExerciseFeedback
                      kind={result.correct ? 'success' : 'caution'}>
                      {result.message}
                    </ExerciseFeedback>
                  </div>
                )}
                {answersVisible && (
                  <p className={styles.answer}>
                    Accepted answer{blank.acceptedAnswers.length === 1 ? '' : 's'}:{' '}
                    {blank.acceptedAnswers.join(', ')}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
        <div className={styles.actions}>
          <button className="button button--primary" type="submit">
            Check answers
          </button>
          {submittedOnce && !answersVisible && (
            <button
              className="button button--secondary"
              type="button"
              onClick={() => setAnswersVisible(true)}>
              Show answers
            </button>
          )}
          {submittedOnce && (
            <button
              className="button button--secondary"
              type="button"
              onClick={retry}>
              Retry
            </button>
          )}
        </div>
        {!caseSensitive && (
          <p className={styles.note}>Answers are checked without regard to letter case.</p>
        )}
      </form>
      {activityError && (
        <ExerciseFeedback kind="caution">{activityError}</ExerciseFeedback>
      )}
      {results.some((result) => result?.correct === false) && (
        <RescueClips topicId={topicId} />
      )}
      <ReportProblem
        topicId={topicId}
        section="practice"
        contentTitle={prompt}
      />
    </section>
  );
}
