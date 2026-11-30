import type {FormEvent, ReactElement} from 'react';
import {useEffect, useState} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import {useProgress} from '@site/src/context/ProgressContext';
import type {Topic} from '@site/src/data/topics';
import styles from './styles.module.css';

type ReviewQuestion = Topic['reviewQuestions'][number];
type Props = {chapterId: string; chapterTitle: string; questions: ReviewQuestion[]};

function randomTen(questions: ReviewQuestion[]) {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other]!, shuffled[index]!];
  }
  return shuffled.slice(0, 10);
}

export default function ChapterReview({chapterId, chapterTitle, questions}: Props): ReactElement {
  const {recordChapterReview, progress} = useProgress();
  const [active, setActive] = useState<ReviewQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [score, setScore] = useState<number | null>(null);
  useEffect(() => {setActive(randomTen(questions));}, [chapterId]);
  const mastered = (progress.masteredChapterIds ?? []).includes(chapterId);
  function startAgain() {setAnswers({}); setScore(null); setActive(randomTen(questions));}
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const correct = active.filter((question) => answers[question.id] === question.correctOptionId).length;
    const nextScore = active.length ? Math.round((correct / active.length) * 100) : 0;
    setScore(nextScore);
    recordChapterReview(chapterId, nextScore);
  }
  return <section className={styles.review} aria-labelledby="chapter-review-title">
    <h2 id="chapter-review-title">Chapter review · {chapterTitle}</h2>
    <p>Answer up to 10 questions selected at random from this chapter’s practice. Pass with at least 80%.</p>
    {active.length === 0 ? <p>No review questions are available yet. Add a quizQuestions bank to a section in this chapter.</p> : <form onSubmit={submit}>
      <ol className={styles.questions}>{active.map((question, index) => <li key={`${question.id}-${index}`}>
        <fieldset disabled={score !== null}><legend>{question.prompt}</legend>{question.options.map((option) => <label key={option.id}>
          <input required type="radio" name={`chapter-${chapterId}-${index}`} value={option.id} checked={answers[question.id] === option.id} onChange={() => setAnswers((current) => ({...current, [question.id]: option.id}))}/>
          <span>{option.text}</span>
        </label>)}</fieldset>
      </li>)}</ol>
      {score === null ? <button className="button button--primary" type="submit">Submit review</button> : <>
        <ExerciseFeedback kind={score >= 80 ? 'success' : 'info'}>{score >= 80 ? `Chapter mastered · ${score}%` : `${score}% · You need 80% to master this chapter.`}</ExerciseFeedback>
        {mastered && <p className={styles.badge} role="status">✓ Chapter mastered</p>}
        <ol className={styles.answers}>{active.map((question) => <li key={question.id}><strong>{question.prompt}</strong><p>{answers[question.id] === question.correctOptionId ? 'Correct.' : `Review: ${question.explanation}`}</p></li>)}</ol>
        <button className="button button--secondary" type="button" onClick={startAgain}>Try another set</button>
      </>}
    </form>}
  </section>;
}
