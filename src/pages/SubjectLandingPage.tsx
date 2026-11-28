import Head from '@docusaurus/Head';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import {useMemo, useState, type CSSProperties, type ReactElement} from 'react';
import TopicCard from '@site/src/components/TopicCard';
import WatchCard from '@site/src/components/WatchCard';
import {useProgress} from '@site/src/context/ProgressContext';
import {SUBJECTS} from '@site/src/data/subjects';
import {getSubjectMetrics} from '@site/src/data/subjectStats';
import {TOPICS} from '@site/src/data/topics';
import {VIDEO_LIBRARY} from '@site/src/constants/videos';
import styles from './subject.module.css';

type Props = {
  subjectId: string;
};

type TopicFilter = 'all' | 'not-started' | 'in-progress' | 'completed';
type SubjectStyle = CSSProperties & {
  '--subject-accent': string;
  '--subject-soft': string;
};

export default function SubjectLandingPage({
  subjectId,
}: Props): ReactElement {
  const {progress, ready} = useProgress();
  const [filter, setFilter] = useState<TopicFilter>('all');
  const [sort, setSort] = useState<'course' | 'az'>('course');
  const subject = SUBJECTS.find((item) => item.id === subjectId);
  const subjectTopics = TOPICS.filter((topic) => topic.subject === subjectId);

  const visibleTopics = useMemo(() => {
    const filtered = subjectTopics.filter((topic) => {
      const state = progress.topics[topic.id];
      switch (filter) {
        case 'not-started':
          return !state || state.status === 'not-started';
        case 'in-progress':
          return Boolean(state && state.status === 'in-progress');
        case 'completed':
          return state?.status === 'mastered';
        default:
          return true;
      }
    });
    return filtered.sort((left, right) =>
      sort === 'az'
        ? left.title.localeCompare(right.title)
        : left.order - right.order || left.title.localeCompare(right.title),
    );
  }, [subjectTopics, filter, sort, progress.topics]);

  if (!subject) {
    return (
      <Layout>
        <main className={styles.main}>
          <h1>Subject not found</h1>
          <Link to="/subjects">Browse subjects</Link>
        </main>
      </Layout>
    );
  }

  const metrics = getSubjectMetrics(subject.id, progress);
  const style: SubjectStyle = {
    '--subject-accent': subject.accentColor,
    '--subject-soft': subject.softBackgroundColor,
  };
  const targetTopic =
    subjectTopics.find(
      (topic) =>
        topic.id === progress.lastActiveTopicId &&
        progress.topics[topic.id]?.status !== 'mastered',
    ) ?? subjectTopics.find((topic) => progress.topics[topic.id]?.status !== 'mastered');
  const subjectWeakSpots = progress.weakSpots.filter((spot) =>
    subjectTopics.some((topic) => topic.id === spot.topicId),
  );
  const videos = Object.values(VIDEO_LIBRARY).filter((video) =>
    subjectTopics.some((topic) => topic.id === video.topicId),
  );
  const groups = new Map<string, typeof visibleTopics>();
  const orderedUnits = subject.units ?? [];
  for (const unit of orderedUnits) {
    groups.set(unit, visibleTopics.filter((topic) => topic.unit === unit));
  }
  const unlistedTopics = visibleTopics.filter(
    (topic) => !topic.unit || !orderedUnits.includes(topic.unit),
  );
  if (unlistedTopics.length > 0) {
    groups.set('Other topics', unlistedTopics);
  }
  if (orderedUnits.length === 0 && groups.size === 0) {
    groups.set('Topics', visibleTopics);
  }

  return (
    <Layout>
      <Head>
        <title>{subject.name} | Study Space</title>
        <meta name="description" content={subject.description} />
      </Head>
      <main className={styles.main}>
        <header className={styles.hero} style={style}>
          <div className={styles.heroText}>
            <p className={styles.subjectIcon} aria-hidden="true">{subject.icon}</p>
            <p className={styles.eyebrow}>Subject learning path</p>
            <h1>{subject.name}</h1>
            <p>{subject.description}</p>
          </div>
          <div className={styles.heroStats} aria-label={`${subject.name} summary`}>
            <span>{metrics.topicCount} topics</span>
            <span>{(metrics.estimatedMinutes / 60).toFixed(1)} estimated hours</span>
            <span>{ready ? `${metrics.percentComplete}% complete` : 'Loading progress'}</span>
          </div>
          {metrics.mastered && (
            <p className={styles.mastered} role="status">
              <span aria-hidden="true">★</span> Subject mastered
            </p>
          )}
          {targetTopic ? (
            <Link className="button button--primary button--lg" to={targetTopic.route}>
              {targetTopic.id === progress.lastActiveTopicId
                ? `Continue ${subject.name}`
                : `Start ${subject.name}`}
            </Link>
          ) : subjectTopics.length === 0 ? (
            <p className={styles.emptyText}>Topics for this subject are being prepared.</p>
          ) : (
            <Link className="button button--secondary" to={subjectTopics[0]!.route}>
              Review a topic
            </Link>
          )}
          {subjectWeakSpots.length > 0 && (
            <Link
              className={styles.weakLink}
              to={`${subjectTopics.find((topic) => topic.id === subjectWeakSpots[0]!.topicId)?.route}#practice`}>
              Review weak spots in {subject.name} ({subjectWeakSpots.length})
            </Link>
          )}
        </header>

        <section className={styles.topicSection} aria-labelledby="subject-topics-title">
          <div className={styles.sectionHeading}>
            <h2 id="subject-topics-title">Topics</h2>
            <label>
              <span>Sort topics</span>
              <select value={sort} onChange={(event) => setSort(event.target.value as 'course' | 'az')}>
                <option value="course">Course order</option>
                <option value="az">A to Z</option>
              </select>
            </label>
          </div>
          <div className={styles.filters} role="group" aria-label="Filter topics by progress">
            {([
              ['all', 'All'],
              ['not-started', 'Not started'],
              ['in-progress', 'In progress'],
              ['completed', 'Completed'],
            ] as const).map(([value, label]) => (
              <button
                className="button button--secondary"
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}>
                {label}
              </button>
            ))}
          </div>
          {visibleTopics.length === 0 ? (
            <p role="status">
              {subjectTopics.length === 0
                ? 'There are no topics here yet.'
                : 'No topics match this progress filter.'}
            </p>
          ) : (
            [...groups.entries()].map(([unit, unitTopics]) =>
              unitTopics.length > 0 ? (
                <section key={unit} aria-labelledby={`unit-${unit.replace(/\W/g, '-')}`}>
                  <h3 id={`unit-${unit.replace(/\W/g, '-')}`}>{unit}</h3>
                  <div className={styles.topicGrid}>
                    {unitTopics.map((topic) => (
                      <TopicCard
                        key={topic.id}
                        topic={topic}
                        progress={progress.topics[topic.id]}
                      />
                    ))}
                  </div>
                </section>
              ) : null,
            )
          )}
        </section>

        <section className={styles.videoSection} aria-labelledby="subject-videos-title">
          <h2 id="subject-videos-title">Videos in {subject.name}</h2>
          {videos.length === 0 ? (
            <p>No videos have been added to this subject yet.</p>
          ) : (
            <div className={styles.videoGrid}>
              {videos.map((video) => (
                <WatchCard key={video.id} {...video} />
              ))}
            </div>
          )}
        </section>
      </main>
    </Layout>
  );
}
