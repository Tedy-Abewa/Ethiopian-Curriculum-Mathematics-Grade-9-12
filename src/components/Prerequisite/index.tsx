import Link from '@docusaurus/Link';
import type {ReactElement} from 'react';
import {TOPICS} from '@site/src/data/topics';
import styles from './styles.module.css';

export default function Prerequisite({node}: {node: string}): ReactElement {
  const topic = TOPICS.find((item) => item.id === node || item.route === `/${node}` || item.route === node);
  return <aside className={styles.card} aria-label="Prerequisite">
    <span aria-hidden="true">↻</span><div><strong>Refresh from {topic?.grade.replace('grade-', 'Grade ') ?? 'earlier learning'}</strong><p>{topic ? topic.title : 'Review this prerequisite before continuing.'}</p>
      {topic ? <Link to={topic.route}>Open prerequisite · {topic.number}</Link> : <span className={styles.missing}>This prerequisite is not available in the current curriculum.</span>}
    </div>
  </aside>;
}
