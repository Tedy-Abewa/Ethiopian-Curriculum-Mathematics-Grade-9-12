import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import Head from '@docusaurus/Head';
import {useMemo, useState} from 'react';
import DailyGoal from '@site/src/components/DailyGoal';
import ProgressTools from '@site/src/components/ProgressTools';
import SpacedRevisionDashboard from '@site/src/components/SpacedRevisionDashboard';
import TopicCard from '@site/src/components/TopicCard';
import {useProgress} from '@site/src/context/ProgressContext';
import {useProfile} from '@site/src/context/ProfileContext';
import {useSiteSettings} from '@site/src/context/SettingsContext';
import OnboardingCard from '@site/src/components/OnboardingCard';
import SubjectCard from '@site/src/components/SubjectCard';
import {SUBJECTS} from '@site/src/data/subjects';
import {TOPICS} from '@site/src/data/topics';
import GradeSwitcher from '@site/src/components/GradeSwitcher';
import {getGradeSubjects, gradeIdFromProfile} from '@site/src/data/curriculumHelpers';
import {GRADES} from '@site/src/data/grades';
import styles from './index.module.css';

export default function Home() {
  const {progress, ready} = useProgress();
  const {profile} = useProfile();
  const {settings} = useSiteSettings();
  const gradeId = gradeIdFromProfile(profile.level);
  const gradeName = GRADES.find((grade) => grade.id === gradeId)?.name ?? 'Grade';
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const subjectsByPreference = [...getGradeSubjects(gradeId)].sort((left, right) => {
    const leftFavourite = profile.favouriteSubjectIds.includes(left.id);
    const rightFavourite = profile.favouriteSubjectIds.includes(right.id);
    return Number(rightFavourite) - Number(leftFavourite) || left.order - right.order;
  });
  const filteredTopics = useMemo(() => {
    const query = search.trim().toLowerCase();
    return TOPICS.filter((topic) => {
      const subject = SUBJECTS.find((item) => item.id === topic.subject);
      return (
        topic.grade === gradeId &&
        (subjectFilter === 'all' || topic.subject === subjectFilter) &&
        (!query ||
          `${topic.title} ${topic.pathLabel} ${gradeName} ${subject?.name ?? topic.subject} ${topic.summary}`
            .toLowerCase()
            .includes(query))
      );
    });
  }, [gradeId, gradeName, search, subjectFilter]);
  const continueTopic =
    TOPICS.find((topic) => topic.id === progress.lastActiveTopicId) ??
    TOPICS[0]!;
  const continueProgress = progress.topics[continueTopic.id];

  return (
    <Layout>
      <Head>
        <title>Learn at your pace | Study Space</title>
        <meta
          name="description"
          content="Friendly mathematics notes and practice for secondary students."
        />
      </Head>
      <main className={styles.home}>
        <section className={styles.hero}>
          <p className={styles.eyebrow}>A calmer way to learn</p>
          <h1>Understand the steps. Build your confidence.</h1>
          <div className={styles.gradeControl}><strong>Your grade</strong> <GradeSwitcher /></div>
          <p className={styles.intro}>
            Short mathematics notes, clear examples, and focused practice for
            secondary students. Your learning progress stays in this browser.
          </p>
        </section>
        <OnboardingCard />
        <section className={styles.continue} aria-labelledby="continue-title">
          <div className={styles.continueCopy}>
            <p className={styles.eyebrow}>Your learning path</p>
            <h2 id="continue-title">Continue where you left off</h2>
            {!ready ? (
              <p>Loading your saved progress…</p>
            ) : (
              <p>
                {progress.lastActiveTopicId
                  ? `Next up: ${continueTopic.title}`
                  : 'Choose a topic to begin. Your place will be saved here.'}
              </p>
            )}
            <Link
              className="button button--primary button--lg"
              to={continueTopic.route}>
              {progress.lastActiveTopicId ? 'Continue topic' : 'Start learning'}
            </Link>
          </div>
          <TopicCard
            topic={continueTopic}
            progress={continueProgress}
            actionLabel="Open this topic"
          />
        </section>
        <DailyGoal />
        <SpacedRevisionDashboard />
        <section className={styles.subjectSection} aria-labelledby="my-subjects-title">
          <div className={styles.sectionHeading}>
            <h2 id="my-subjects-title">My subjects</h2>
            <Link to="/profile">Choose favourite subjects</Link>
          </div>
          <div className={styles.subjectGrid}>
            {subjectsByPreference.map((subject) => (
              <SubjectCard
                key={subject.id}
                subject={subject}
                progress={progress}
                gradeId={gradeId}
                to={`/${gradeId}/${subject.id}`}
              />
            ))}
          </div>
        </section>
        {!settings.hideStreakAndXp && (
          <section className={styles.stats} aria-label="Your learning summary">
            <div className={styles.stat}>
              <span className={styles.statNumber}>{progress.streak.current}</span>
              <span>day streak</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statNumber}>{progress.xp}</span>
              <span>XP from correct answers</span>
            </div>
          </section>
        )}
        <section className={styles.topicSection} aria-labelledby="topics-title">
          <h2 id="topics-title">Explore topics</h2>
          <label className={styles.searchLabel} htmlFor="topic-search">
            Search topics
          </label>
          <input
            className={styles.search}
            id="topic-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by topic or subject"
          />
          <div className={styles.subjectFilters} aria-label="Filter topics by subject">
            <button
              className="button button--secondary"
              type="button"
              aria-pressed={subjectFilter === 'all'}
              onClick={() => setSubjectFilter('all')}>
              All subjects
            </button>
            {subjectsByPreference.map((subject) => (
              <button
                className="button button--secondary"
                key={subject.id}
                type="button"
                aria-pressed={subjectFilter === subject.id}
                onClick={() => setSubjectFilter(subject.id)}>
                {subject.icon} {subject.name}
              </button>
            ))}
          </div>
          {filteredTopics.length === 0 ? (
            <p role="status">
              No topics match this search and subject filter. Try another subject
              or start a topic from the subject list.
            </p>
          ) : (
            <div className={styles.topicGrid}>
              {filteredTopics.map((topic) => (
                <div key={topic.id}>
                  <TopicCard topic={topic} progress={progress.topics[topic.id]} />
                  <p className={styles.searchPath}>{gradeName} › {SUBJECTS.find((subject) => subject.id === topic.subject)?.name ?? topic.subject} › {topic.pathLabel}</p>
                </div>
              ))}
            </div>
          )}
        </section>
        <ProgressTools />
      </main>
    </Layout>
  );
}
