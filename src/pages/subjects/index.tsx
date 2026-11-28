import Head from '@docusaurus/Head';
import Layout from '@theme/Layout';
import type {ReactElement} from 'react';
import SubjectCard from '@site/src/components/SubjectCard';
import {useProgress} from '@site/src/context/ProgressContext';
import {SUBJECTS} from '@site/src/data/subjects';
import styles from './subjects.module.css';

export default function SubjectsPage(): ReactElement {
  const {progress} = useProgress();
  const subjects = [...SUBJECTS].sort((left, right) => left.order - right.order);

  return (
    <Layout>
      <Head>
        <title>Subjects | Study Space</title>
        <meta name="description" content="Browse all subjects and their learning paths." />
      </Head>
      <main className={styles.main}>
        <header>
          <p className={styles.eyebrow}>Choose a learning path</p>
          <h1>Subjects</h1>
          <p>Explore topics, practice, and videos for each subject.</p>
        </header>
        <div className={styles.grid}>
          {subjects.map((subject) => (
            <SubjectCard key={subject.id} subject={subject} progress={progress} />
          ))}
        </div>
      </main>
    </Layout>
  );
}
