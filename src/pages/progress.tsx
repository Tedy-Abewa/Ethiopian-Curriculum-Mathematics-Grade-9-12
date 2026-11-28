import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import {useMemo, type ReactElement} from 'react';
import AccessibleBarChart, {
  type BarChartItem,
} from '@site/src/components/AccessibleBarChart';
import {useProgress} from '@site/src/context/ProgressContext';
import {useSiteSettings} from '@site/src/context/SettingsContext';
import {TOPICS} from '@site/src/data/topics';
import styles from './progress.module.css';

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getRecentDays(days: number): string[] {
  return Array.from({length: days}, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (days - index - 1));
    return localDateKey(date);
  });
}

function formatDay(dateKey: string): string {
  const [, month, day] = dateKey.split('-');
  return `${month}/${day}`;
}

export default function ProgressPage(): ReactElement {
  const {progress} = useProgress();
  const {settings} = useSiteSettings();
  const days7 = getRecentDays(7);
  const days30 = getRecentDays(30);
  const weeklySeconds = days7.reduce(
    (total, day) => total + (progress.studySecondsByDate?.[day] ?? 0),
    0,
  );
  const completed = TOPICS.filter(
    (topic) => progress.topics[topic.id]?.status === 'mastered',
  ).length;
  const accuracyItems = useMemo<BarChartItem[]>(
    () =>
      TOPICS.map((topic) => {
        const record = progress.topics[topic.id];
        return {
          label: topic.title,
          value:
            record && record.attempts > 0
              ? Math.round((record.correctAnswers / record.attempts) * 100)
              : -1,
        };
      })
        .filter((item) => item.value >= 0)
        .sort((left, right) => right.value - left.value || left.label.localeCompare(right.label)),
    [progress.topics],
  );
  const rankedTopics = TOPICS.map((topic) => {
    const record = progress.topics[topic.id];
    return record && record.attempts >= 5
      ? {
          topic,
          attempts: record.attempts,
          accuracy: Math.round((record.correctAnswers / record.attempts) * 100),
        }
      : null;
  })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((left, right) => right.accuracy - left.accuracy);
  const activity7: BarChartItem[] = days7.map((day) => ({
    label: formatDay(day),
    value: progress.activityByDate?.[day] ?? 0,
  }));
  const activity30: BarChartItem[] = days30.map((day) => ({
    label: formatDay(day),
    value: progress.activityByDate?.[day] ?? 0,
  }));

  return (
    <Layout>
      <Head>
        <title>My Progress | Study Space</title>
        <meta name="description" content="Review your topic progress and study activity." />
      </Head>
      <main className={styles.main}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Your learning summary</p>
          <h1>My Progress</h1>
          <p>Progress is stored only in this browser.</p>
        </header>
        {TOPICS.length === 0 ? (
          <section className={styles.empty}>
            <h2>Start your first topic</h2>
            <p>Your progress will appear here as you learn.</p>
            <Link className="button button--primary" to="/subjects">
              Browse subjects
            </Link>
          </section>
        ) : (
          <>
            <section className={styles.stats} aria-label="Progress overview">
              <article>
                <strong>{completed}</strong>
                <span>Topics completed</span>
              </article>
              <article>
                <strong>{Math.floor(weeklySeconds / 60)} min</strong>
                <span>Approx. study time this week</span>
              </article>
              {!settings.hideStreakAndXp && (
                <>
                  <article>
                    <strong>{progress.streak.current}</strong>
                    <span>Current streak</span>
                  </article>
                  <article>
                    <strong>{progress.xp}</strong>
                    <span>Total XP</span>
                  </article>
                </>
              )}
            </section>
            <section className={styles.chartSection} aria-labelledby="accuracy-heading">
              <h2 id="accuracy-heading">Accuracy by topic</h2>
              {accuracyItems.length === 0 ? (
                <div className={styles.empty}>
                  <p>Try a practice question to see your accuracy here.</p>
                  <Link className="button button--primary" to={TOPICS[0]!.route}>
                    Start your first topic
                  </Link>
                </div>
              ) : (
                <AccessibleBarChart
                  title="Accuracy by topic"
                  unit="percent"
                  items={accuracyItems}
                  maximum={100}
                />
              )}
            </section>
            <section className={styles.chartSection} aria-labelledby="topic-strengths">
              <h2 id="topic-strengths">Strongest and weakest topics</h2>
              <p>Only topics with at least five recorded attempts are included.</p>
              {rankedTopics.length === 0 ? (
                <p>No topic has five attempts yet. Practice at your own pace.</p>
              ) : (
                <div className={styles.strengthGrid}>
                  <div>
                    <h3>Strongest</h3>
                    <ol>
                      {rankedTopics.slice(0, 3).map((item) => (
                        <li key={item.topic.id}>
                          <Link to={item.topic.route}>{item.topic.title}</Link>
                          <span>{item.accuracy}% · {item.attempts} attempts</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <h3>Weakest</h3>
                    <ol>
                      {[...rankedTopics].reverse().slice(0, 3).map((item) => (
                        <li key={item.topic.id}>
                          <Link to={item.topic.route}>{item.topic.title}</Link>
                          <span>{item.accuracy}% · {item.attempts} attempts</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}
            </section>
            <section className={styles.chartSection} aria-labelledby="activity-heading">
              <h2 id="activity-heading">Activity</h2>
              <div className={styles.activityCharts}>
                <AccessibleBarChart
                  title="Activity in the last 7 days"
                  unit="study actions"
                  items={activity7}
                />
                <AccessibleBarChart
                  title="Activity in the last 30 days"
                  unit="study actions"
                  items={activity30}
                />
              </div>
            </section>
          </>
        )}
      </main>
    </Layout>
  );
}
