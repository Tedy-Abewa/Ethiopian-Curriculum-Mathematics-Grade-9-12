import {useState, type ChangeEvent, type ReactElement} from 'react';
import ExerciseFeedback from '@site/src/components/ExerciseFeedback';
import {useLearningTools} from '@site/src/context/LearningToolsContext';
import styles from './styles.module.css';

const GOAL_OPTIONS = [1, 2, 3, 4, 5];

export default function DailyGoal(): ReactElement {
  const {
    data,
    ready,
    storageError,
    todayTopicCount,
    setDailyGoal,
  } = useLearningTools();
  const [message, setMessage] = useState<string | null>(null);

  function changeGoal(event: ChangeEvent<HTMLSelectElement>) {
    const result = setDailyGoal(Number(event.currentTarget.value));
    setMessage(result.ok === false ? result.message : null);
  }

  return (
    <section className={styles.goal} aria-labelledby="daily-goal-title">
      <div className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>A gentle daily target</p>
          <h2 id="daily-goal-title">Today&apos;s learning goal</h2>
        </div>
        <label className={styles.goalSelect}>
          <span>Topics per day</span>
          <select
            aria-label="Daily topic goal"
            value={data.dailyGoal}
            onChange={changeGoal}
            disabled={!ready}>
            {GOAL_OPTIONS.map((goal) => (
              <option value={goal} key={goal}>
                {goal} {goal === 1 ? 'topic' : 'topics'}
              </option>
            ))}
          </select>
        </label>
      </div>
      {ready ? (
        <>
          <progress
            className={styles.progress}
            value={Math.min(todayTopicCount, data.dailyGoal)}
            max={data.dailyGoal}
            aria-label={`${Math.min(todayTopicCount, data.dailyGoal)} of ${data.dailyGoal} topics studied today`}
          />
          <p className={styles.summary}>
            {todayTopicCount >= data.dailyGoal
              ? `You studied ${todayTopicCount} ${todayTopicCount === 1 ? 'topic' : 'topics'} today and reached your goal.`
              : `${todayTopicCount} of ${data.dailyGoal} ${data.dailyGoal === 1 ? 'topic' : 'topics'} studied today. Your progress stays in this browser.`}
          </p>
        </>
      ) : (
        <p role="status">Loading today&apos;s goal…</p>
      )}
      <p className={styles.note}>
        A topic counts once when you open its notes or try an exercise. Video
        watching is never counted.
      </p>
      {message && (
        <ExerciseFeedback kind="caution">{message}</ExerciseFeedback>
      )}
      {storageError && (
        <ExerciseFeedback kind="caution">{storageError}</ExerciseFeedback>
      )}
    </section>
  );
}
