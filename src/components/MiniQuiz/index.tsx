import {useId, useState, type FormEvent, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import ReportProblem from '@site/src/components/ReportProblem';
import RescueClips from '@site/src/components/RescueClips';
import {useLearningTools} from '@site/src/context/LearningToolsContext';
import {useProgress} from '@site/src/context/ProgressContext';
import styles from './styles.module.css';

export type MiniQuizOption = {
  id: string;
  text: string;
};

export type MiniQuizQuestion = {
  id: string;
  prompt: string;
  options: MiniQuizOption[];
  correctOptionId: string;
  hint: string;
  explanation: string;
};

type MiniQuizProps = {
  id: string;
  topicId: string;
  questions: MiniQuizQuestion[];
};

type QuizResult = {
  score: number;
  answers: Record<string, boolean>;
};

const QUESTION_COUNT = 5;
const PASS_PERCENT = 80;

function chooseRandomQuestions(
  questions: MiniQuizQuestion[],
): MiniQuizQuestion[] {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [
      shuffled[randomIndex]!,
      shuffled[index]!,
    ];
  }
  return shuffled.slice(0, QUESTION_COUNT);
}

export default function MiniQuiz({
  id,
  topicId,
  questions,
}: MiniQuizProps): ReactElement {
  const generatedId = useId();
  const quizId = id || generatedId;
  const {recordQuizResult} = useProgress();
  const {recordTopicStudied} = useLearningTools();
  const [activeQuestions, setActiveQuestions] = useState<MiniQuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [showExplanations, setShowExplanations] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);

  function startQuiz() {
    setActiveQuestions(chooseRandomQuestions(questions));
    setAnswers({});
    setResult(null);
    setShowExplanations(false);
  }

  function submitQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const checkedAnswers = activeQuestions.map((question) => ({
      questionId: question.id,
      correct: answers[question.id] === question.correctOptionId,
    }));
    const correctCount = checkedAnswers.filter((answer) => answer.correct).length;
    const score = Math.round((correctCount / QUESTION_COUNT) * 100);

    const activityResult = recordTopicStudied(topicId);
    setActivityError(
      activityResult.ok === false ? activityResult.message : null,
    );
    recordQuizResult(topicId, quizId, checkedAnswers, score);
    const answerResults: Record<string, boolean> = {};
    for (const answer of checkedAnswers) {
      answerResults[answer.questionId] = answer.correct;
    }

    setResult({
      score,
      answers: answerResults,
    });
    setShowExplanations(false);
  }

  const passed = result !== null && result.score >= PASS_PERCENT;

  return (
    <section className={styles.quiz} aria-labelledby="mini-quiz">
      <h3 id="mini-quiz">Mini quiz</h3>
      <p>Answer five randomly selected questions. A score of 80% masters the topic.</p>
      {questions.length < QUESTION_COUNT ? (
        <ExerciseFeedback kind="caution">
          This topic needs at least five quiz questions before the quiz can start.
        </ExerciseFeedback>
      ) : activeQuestions.length === 0 ? (
        <button
          className="button button--primary"
          type="button"
          onClick={startQuiz}>
          Start mini quiz
        </button>
      ) : result === null ? (
        <form onSubmit={submitQuiz}>
          <ol className={styles.questionList}>
            {activeQuestions.map((question, index) => (
              <li key={question.id}>
                <fieldset className={styles.question}>
                  <legend>
                    {index + 1}. {question.prompt}
                  </legend>
                  {question.options.map((option) => (
                    <label className={styles.option} key={option.id}>
                      <input
                        type="radio"
                        name={`${quizId}-${question.id}`}
                        value={option.id}
                        checked={answers[question.id] === option.id}
                        onChange={() =>
                          setAnswers((previous) => ({
                            ...previous,
                            [question.id]: option.id,
                          }))
                        }
                      />
                      <span>{option.text}</span>
                    </label>
                  ))}
                </fieldset>
              </li>
            ))}
          </ol>
          <button className="button button--primary" type="submit">
            Check quiz
          </button>
        </form>
      ) : (
        <div className={styles.results}>
          <ExerciseFeedback kind={passed ? 'success' : 'info'}>
            {passed
              ? `You scored ${Math.round((result.score / 100) * QUESTION_COUNT)}/${QUESTION_COUNT} (${result.score}%). Topic mastered.`
              : `You scored ${Math.round((result.score / 100) * QUESTION_COUNT)}/${QUESTION_COUNT} (${result.score}%). Review the hints and try again.`}
          </ExerciseFeedback>
          {passed && (
            <p className={styles.masteredBadge}>
              <span aria-hidden="true">★</span> Topic mastered
            </p>
          )}
          <ol className={styles.reviewList}>
            {activeQuestions.map((question) => {
              const correct = result.answers[question.id] ?? false;
              const correctOption = question.options.find(
                (option) => option.id === question.correctOptionId,
              );

              return (
                <li key={question.id}>
                  <strong>{question.prompt}</strong>
                  <ExerciseFeedback kind={correct ? 'success' : 'caution'}>
                    {correct
                      ? 'Correct.'
                      : `Not correct yet. Hint: ${question.hint}`}
                  </ExerciseFeedback>
                  {showExplanations && (
                    <p className={styles.explanation}>
                      <strong>Explanation:</strong> {question.explanation}{' '}
                      <strong>Answer:</strong> {correctOption?.text}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          {Object.values(result.answers).some((correct) => !correct) && (
            <RescueClips topicId={topicId} />
          )}
          <div className={styles.actions}>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => setShowExplanations((visible) => !visible)}>
              {showExplanations ? 'Hide explanations' : 'Show explanations'}
            </button>
            <button
              className="button button--primary"
              type="button"
              onClick={startQuiz}>
              Retake quiz
            </button>
          </div>
        </div>
      )}
      {activityError && (
        <ExerciseFeedback kind="caution">{activityError}</ExerciseFeedback>
      )}
      <ReportProblem
        topicId={topicId}
        section="mini-quiz"
        contentTitle="Topic mini quiz"
      />
    </section>
  );
}
