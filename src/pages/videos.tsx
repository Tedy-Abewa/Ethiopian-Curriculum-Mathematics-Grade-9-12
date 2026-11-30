import Head from '@docusaurus/Head';
import Layout from '@theme/Layout';
import type {ReactElement} from 'react';
import {useMemo, useState} from 'react';
import WatchCard from '@site/src/components/WatchCard';
import {GRADES} from '@site/src/data/grades';
import {SUBJECTS} from '@site/src/data/subjects';
import {ALL_VIDEOS} from '@site/src/data/videoRegistry';
import {TOPICS} from '@site/src/data/topics';
import styles from './videos.module.css';

type Group = {grade: string; subject: string; chapter: string; videos: typeof ALL_VIDEOS};

export default function VideosPage(): ReactElement {
  const [query, setQuery] = useState('');
  const [grade, setGrade] = useState('all');
  const [subject, setSubject] = useState('all');
  const [status, setStatus] = useState('all');
  const groups = useMemo(() => {
    const filtered = ALL_VIDEOS.filter((video) => {
      const nodes = TOPICS.filter((topic) => video.nodes.includes(topic.id));
      const matchesGrade = grade === 'all' || nodes.some((node) => node.grade === grade);
      const matchesSubject = subject === 'all' || nodes.some((node) => node.subject === subject);
      const matchesStatus = status === 'all' || video.status === status;
      const searchable = [video.label, video.videoId, video.key, video.channel, ...nodes.map((node) => `${node.grade} ${node.subjectName} ${node.chapter} ${node.title}`)].join(' ').toLowerCase();
      return matchesGrade && matchesSubject && matchesStatus && searchable.includes(query.trim().toLowerCase());
    });
    const grouped = new Map<string, Group>();
    for (const video of filtered) {
      const nodes = TOPICS.filter((topic) => video.nodes.includes(topic.id));
      if (!nodes.length) {
        const key = 'Unassigned videos';
        const group = grouped.get(key) ?? {grade: '', subject: '', chapter: key, videos: []};
        group.videos.push(video);
        grouped.set(key, group);
        continue;
      }
      for (const node of nodes) {
        const key = `${node.grade}/${node.subject}/${node.chapterId}`;
        const group = grouped.get(key) ?? {grade: node.grade, subject: node.subject, chapter: `${node.chapterNumber} ${node.chapter}`, videos: []};
        if (!group.videos.some((item) => item.key === video.key)) group.videos.push(video);
        grouped.set(key, group);
      }
    }
    return [...grouped.values()];
  }, [query, grade, subject, status]);

  return <Layout>
    <Head><title>Videos | Study Space</title><meta name="description" content="Browse curriculum videos by grade, subject, and chapter." /></Head>
    <main className={styles.main}>
      <header><p className={styles.eyebrow}>Curriculum library</p><h1>Videos</h1><p>Browse video lessons attached to curriculum topics. Select a thumbnail to load the YouTube player.</p></header>
      <section className={styles.filters} aria-label="Filter videos">
        <label>Search<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title, chapter, or video ID" /></label>
        <label>Grade<select value={grade} onChange={(event) => setGrade(event.target.value)}><option value="all">All grades</option>{GRADES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Subject<select value={subject} onChange={(event) => setSubject(event.target.value)}><option value="all">All subjects</option>{SUBJECTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="ok">Available</option><option value="unchecked">Unchecked</option><option value="unavailable">Unavailable</option></select></label>
      </section>
      {groups.length === 0 ? <p role="status">No videos match these filters.</p> : groups.map((group) => {
        const gradeName = GRADES.find((item) => item.id === group.grade)?.name;
        const subjectName = SUBJECTS.find((item) => item.id === group.subject)?.name;
        const title = [gradeName, subjectName, group.chapter].filter(Boolean).join(' › ');
        return <section key={`${group.grade}-${group.subject}-${group.chapter}`} className={styles.group}>
          <h2>{title}</h2>
          <div className={styles.grid}>{group.videos.map((video) => <article className={styles.video} key={video.key}>
            <span className={`${styles.status} ${styles[video.status]}`}>{video.status}</span>
            <WatchCard video={video.key} />
          </article>)}</div>
        </section>;
      })}
    </main>
  </Layout>;
}
