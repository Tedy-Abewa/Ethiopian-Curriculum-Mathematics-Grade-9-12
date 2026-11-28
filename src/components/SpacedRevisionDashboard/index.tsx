import Link from '@docusaurus/Link';
import type {ReactElement} from 'react';
import {useLearningTools} from '@site/src/context/LearningToolsContext';
import {TOPICS} from '@site/src/data/topics';
import styles from './styles.module.css';

export default function SpacedRevisionDashboard(): ReactElement {
  const {data, ready, dueTopicIds} = useLearningTools();
  const dueTopics = TOPICS.filter((topic) => dueTopicIds.includes(topic.id));
  const upcoming = Object.entries(data.revisions)
    .filter(([topicId, revision]) => !dueTopicIds.includes(topicId))
    .sort((left, right) => left[1].dueDate.localeCompare(right[1].dueDate))
    .map(([topicId, revision]) => ({
      topic: TOPICS.find((item) => item.id === topicId),
      revision,
    }))
    .filter(
      (
        item,
      ): item is {
        topic: (typeof TOPICS)[number];
        revision: (typeof data.revisions)[string];
      } => item.topic !== undefined,
    );

  return (
    <section className={styles.panel} aria-labelledby="revision-title">
      <p className={styles.eyebrow}>Small refreshers help ideas stick</p>
      <h2 id="revision-title">Spaced revision</h2>
      {!ready ? (
        <p role="status">Loading your review schedule…</p>
      ) : dueTopics.length > 0 ? (
        <>
          <p>These topics are ready for a short review. Nothing is locked.</p>
          <ul className={styles.list}>
            {dueTopics.map((topic) => (
              <li key={topic.id}>
                <Link to={topic.route}>Review {topic.title}</Link>
              </li>
            ))}
          </ul>
        </>
      ) : upcoming.length > 0 ? (
        <p>
          Your next review is {upcoming[0]!.topic!.title} on{' '}
          {upcoming[0]!.revision.dueDate}.
        </p>
      ) : (
        <p>
          Study a topic to add it to your local review schedule. Your first
          reminder will be due tomorrow.
        </p>
      )}
      <p className={styles.note}>
        Reviews are scheduled locally after 1, 3, 7, and 14 days. Watching a
        video does not change the schedule.
      </p>
    </section>
  );
}
