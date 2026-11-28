import {useEffect, useId, useState, type ReactElement} from 'react';
import ExerciseFeedback, {
  type ExerciseFeedbackKind,
} from '@site/src/components/ExerciseFeedback';
import RescueClips from '@site/src/components/RescueClips';
import ReportProblem from '@site/src/components/ReportProblem';
import {useLearningTools} from '@site/src/context/LearningToolsContext';
import {useProgress} from '@site/src/context/ProgressContext';
import styles from './styles.module.css';

export type MCQOption = {
  id: string;
  text: string;
  correct: boolean;
  explanation: string;
};

type MCQProps = {
  id: string;
  topicId: string;
  question: string;
  options: MCQOption[];
  multiple?: boolean;
  shuffle?: boolean;
  hint: string;
};

type AnswerFeedback = {
  kind: ExerciseFeedbackKind;
  message: string;
  showExplanations: boolean;
};

function shuffleOptions(options: MCQOption[]): MCQOption[] {
  const shuffled = [...options];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [
      shuffled[randomIndex]!,
      shuffled[index]!,
    ];
  }
  return shuffled;
}

export default function MCQ({
  id,
  topicId,
  question,
  options,
  multiple = false,
  shuffle = false,
  hint,
}: MCQProps): ReactElement {
  const {recordExerciseResult} = useProgress();
  const {recordTopicStudied} = useLearningTools();
  const generatedId = useId();
  const exerciseId = id || generatedId;
  const [displayedOptions, setDisplayedOptions] = useState(options);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayedOptions(shuffle ? shuffleOptions(options) : options);
  }, [options, shuffle]);

  function selectOption(optionId: string) {
    setSelectedIds((previous) => {
      if (!multiple) {
        return [optionId];
      }

      return previous.includes(optionId)
        ? previous.filter((selectedId) => selectedId !== optionId)
        : [...previous, optionId];
    });
    setFeedback(null);
  }

  function checkAnswer() {
    const activityResult = recordTopicStudied(topicId);
    setActivityError(
      activityResult.ok === false ? activityResult.message : null,
    );
    const correctIds = options
      .filter((option) => option.correct)
      .map((option) => option.id);
    const selected = new Set(selectedIds);
    const isCorrect =
      selected.size === correctIds.length &&
      correctIds.every((optionId) => selected.has(optionId));

    if (isCorrect) {
      recordExerciseResult(topicId, id, true);
      setFeedback({
        kind: 'success',
        message: 'Correct. Review the explanations for each option.',
        showExplanations: true,
      });
      return;
    }

    const nextWrongAttempt = wrongAttempts + 1;
    recordExerciseResult(topicId, id, false);
    setWrongAttempts(nextWrongAttempt);
    setFeedback(
      nextWrongAttempt === 1
        ? {
            kind: 'caution',
            message: `Not quite. Hint: ${hint}`,
            showExplanations: false,
          }
        : {
            kind: 'caution',
            message: 'Not quite. Read the explanation for each option, then try again.',
            showExplanations: true,
          },
    );
  }

  function retry() {
    setSelectedIds([]);
    setFeedback(null);
  }

  return (
    <section className={styles.exercise} aria-labelledby={`${exerciseId}-question`}>
      <fieldset className={styles.fieldset}>
        <legend id={`${exerciseId}-question`}>{question}</legend>
        <p className={styles.instruction}>
          {multiple ? 'Select all correct answers.' : 'Select one answer.'}
        </p>
        <div className={styles.options}>
          {displayedOptions.map((option) => (
            <label className={styles.option} key={option.id}>
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={`${exerciseId}-answer`}
                value={option.id}
                checked={selectedIds.includes(option.id)}
                onChange={() => selectOption(option.id)}
              />
              <span>{option.text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className={styles.actions}>
        <button
          className="button button--primary"
          type="button"
          onClick={checkAnswer}>
          Check answer
        </button>
        {feedback && (
          <button
            className="button button--secondary"
            type="button"
            onClick={retry}>
            Retry
          </button>
        )}
      </div>
      {feedback && (
        <>
          <ExerciseFeedback kind={feedback.kind}>
            {feedback.message}
          </ExerciseFeedback>
          {feedback.showExplanations && (
            <ul className={styles.explanations}>
              {options.map((option) => (
                <li key={option.id}>
                  <strong>
                    {option.correct ? 'Correct option: ' : 'Review this option: '}
                  </strong>
                  {option.explanation}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {activityError && (
        <ExerciseFeedback kind="caution">{activityError}</ExerciseFeedback>
      )}
      {feedback?.kind === 'caution' && selectedIds.length > 0 && (
        <RescueClips topicId={topicId} />
      )}
      <ReportProblem
        topicId={topicId}
        section="practice"
        contentTitle={question}
      />
    </section>
  );
}
