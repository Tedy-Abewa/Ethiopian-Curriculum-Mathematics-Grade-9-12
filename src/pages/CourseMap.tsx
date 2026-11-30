import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import type {ReactElement} from 'react';
import {useMemo, useState} from 'react';
import {useProgress} from '@site/src/context/ProgressContext';
import {useProfile} from '@site/src/context/ProfileContext';
import {GRADES} from '@site/src/data/grades';
import {getGradeSubjects, getRollup, getTopicState, gradeIdFromProfile, nodesForSubject} from '@site/src/data/curriculumHelpers';
import {SUBJECTS} from '@site/src/data/subjects';
import ChapterReview from '@site/src/components/ChapterReview';
import VideosInCurriculum from '@site/src/components/VideosInCurriculum';
import {formatCurriculumNumber} from '@site/src/data/numbering';
import styles from './courseMap.module.css';

type Props = {gradeId: string; subjectId?: string; chapterNumber?: string; reviewChapterNumber?: string};

function chapterSlug(title: string) {return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');}

function ProgressRing({percent, label}: {percent: number; label: string}): ReactElement {
  return <span className={styles.ring} style={{'--ring-progress': `${percent * 3.6}deg`} as React.CSSProperties} role="img" aria-label={`${label}: ${percent}% complete`}><span>{percent}%</span></span>;
}

export default function CourseMap({gradeId, subjectId, chapterNumber, reviewChapterNumber}: Props): ReactElement {
  const {progress} = useProgress();
  const {profile} = useProfile();
  const [numberQuery, setNumberQuery] = useState('');
  const [expanded, setExpanded] = useState(true);
  const grade = GRADES.find((item) => item.id === gradeId) ?? GRADES[0]!;
  const subjects = getGradeSubjects(grade.id);
  const subject = SUBJECTS.find((item) => item.id === subjectId);
  const nodes = useMemo(() => subjectId ? nodesForSubject(gradeId, subjectId) : [], [gradeId, subjectId]);
  const chapters = [...new Map(nodes.map((node) => [node.chapterNumber, {number: node.chapterNumber, title: node.chapter}])).values()];
  const shownChapters = chapterNumber ? chapters.filter((chapter) => chapter.number === chapterNumber) : chapters;
  const lookup = nodes.find((node) => node.number === numberQuery.trim());
  const currentChapter = shownChapters[0];
  const chapterNodes = currentChapter ? nodes.filter((node) => node.chapterNumber === currentChapter.number) : nodes;
  const chapterRollup = getRollup(chapterNodes, progress);
  const baseRoute = subjectId ? `/${grade.id}/${subjectId}` : `/${grade.id}`;
  const masteredChapters = progress.masteredChapterIds ?? [];
  const subjectMastered = chapters.length > 0 && chapters.every((chapter) => {
    const node = nodes.find((item) => item.chapterNumber === chapter.number);
    return node ? masteredChapters.includes(node.chapterId) : false;
  });

  return <Layout>
    <Head><title>{chapterNumber && currentChapter ? `${currentChapter.title} | ` : ''}{subject ? `${subject.name} | ` : ''}{grade.name} | Study Space</title></Head>
    <main className={styles.main}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <Link to={`/${grade.id}`}>{grade.name}</Link>{subject && <><span aria-hidden="true">›</span><Link to={`/${grade.id}/${subject.id}`}>{subject.name}</Link></>}
        {chapterNumber && currentChapter && <><span aria-hidden="true">›</span>{reviewChapterNumber ? <Link to={`/${grade.id}/${subjectId}/${currentChapter.number}-${chapterSlug(currentChapter.title)}`}>{formatCurriculumNumber(currentChapter.number)} {currentChapter.title}</Link> : <span aria-current="page">{formatCurriculumNumber(currentChapter.number)} {currentChapter.title}</span>}</>}
        {reviewChapterNumber && <><span aria-hidden="true">›</span><span>Chapter review</span></>}
      </nav>
      {!subjectId ? <>
        <header className={styles.header}><p className={styles.eyebrow}>{profile.level === grade.name ? 'My grade' : 'Browse grade'}</p><h1>{grade.name}</h1><p>Choose a subject to explore its course map.</p></header>
        <div className={styles.subjectGrid}>{subjects.map((item) => {
          const list = nodesForSubject(grade.id, item.id);
          const rollup = getRollup(list, progress);
          return <Link className={styles.subjectCard} key={item.id} to={`/${grade.id}/${item.id}`} style={{'--subject-accent': item.accentColor} as React.CSSProperties}>
            <ProgressRing percent={rollup.percent} label={item.name}/><div><h2>{item.icon} {item.name}</h2><p>{item.description}</p><span>{list.length} learning nodes</span></div>
          </Link>;
        })}</div>
      </> : <>
        <header className={styles.header}><p className={styles.eyebrow}>{chapterNumber && currentChapter ? `${grade.name} · ${subject?.name ?? subjectId} chapter overview` : `${grade.name} course map`}</p><h1>{chapterNumber && currentChapter ? `${currentChapter.number} ${currentChapter.title}` : subject?.name ?? subjectId}</h1><p>{chapterNumber ? `${chapterNodes.reduce((sum, node) => sum + node.estimatedMinutes, 0)} minutes · ${chapterNodes.length} sections` : subject?.description}</p>{subjectMastered && <p className={styles.mastered} role="status">✓ Subject mastered</p>}</header>
        {subjectId && <VideosInCurriculum nodes={chapterNumber ? chapterNodes : nodes} title={chapterNumber ? 'Videos in this chapter' : 'Videos in this subject'} />}
        {reviewChapterNumber && currentChapter && <>
          <Link to={`/${grade.id}/${subjectId}/${currentChapter.number}-${currentChapter.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`}>← Back to {currentChapter.number} {currentChapter.title}</Link>
          <ChapterReview chapterId={chapterNodes[0]?.chapterId ?? `${grade.id}-${subjectId}-${currentChapter.number}`} chapterTitle={`${currentChapter.number} ${currentChapter.title}`} questions={chapterNodes.flatMap((node) => node.reviewQuestions)} />
        </>}
        {chapters.length === 0 ? <p>No published learning nodes are available for this grade and subject yet.</p> : <>
          {!reviewChapterNumber && <div className={styles.toolbar}>
            <label>Go to number <input inputMode="decimal" value={numberQuery} onChange={(event) => setNumberQuery(event.target.value)} onKeyDown={(event) => {if (event.key === 'Enter' && lookup) window.location.href = lookup.route;}} placeholder="1.2.3" aria-describedby="go-number-hint" /></label>
            <span id="go-number-hint" className={styles.hint}>{lookup ? lookup.title : 'Enter a number and press Enter'}</span>
            <button className="button button--secondary" type="button" onClick={() => setExpanded((value) => !value)}>{expanded ? 'Collapse all' : 'Expand all'}</button>
          </div>}
          {!reviewChapterNumber && shownChapters.map((chapter) => {
            const children = nodes.filter((node) => node.chapterNumber === chapter.number);
            const rollup = getRollup(children, progress);
            const continueNode = children.find((node) => node.id === progress.lastActiveTopicId) ?? children[0];
            const isCurrentChapter = currentChapter?.number === chapter.number;
            return <section className={styles.chapter} key={chapter.number}>
              <details open={expanded}>
                  <summary className={styles.chapterSummary}>
                  <ProgressRing percent={rollup.percent} label={`${chapter.title} chapter`}/>
                  <span><strong>{formatCurriculumNumber(chapter.number)} {chapter.title}</strong><small>{rollup.completed}/{rollup.total} completed · {children.reduce((sum, node) => sum + node.estimatedMinutes, 0)} min{masteredChapters.includes(children[0]?.chapterId ?? '') ? ' · ✓ Chapter mastered' : ''}</small></span>
                  <Link className="button button--primary" onClick={(event) => event.stopPropagation()} to={continueNode?.route ?? baseRoute}>{progress.lastActiveTopicId && children.some((node) => node.id === progress.lastActiveTopicId) ? 'Continue' : 'Start'}</Link>
                </summary>
                  <div className={chapterNumber ? styles.sectionTiles : ''}>
                  <ol className={styles.nodeList}>
                  {children.map((node) => {
                    const state = getTopicState(node.id, progress, nodes);
                    return <li key={node.id} style={{'--depth': Math.max(0, node.number.split('.').length - 2)} as React.CSSProperties}>
                      <Link to={node.route}><span className={styles.status} aria-label={state}>{state === 'completed' ? '✓' : state === 'in-progress' ? '◷' : '○'}</span><span className={styles.nodeNumber}>{formatCurriculumNumber(node.number)}</span><span className={styles.nodeTitle}>{node.title}</span><span className={styles.minutes}>{node.estimatedMinutes} min</span></Link>
                    </li>;
                  })}
                </ol>
                  {chapterNumber && <Link className="button button--secondary" to={`/${grade.id}/${subjectId}/${chapter.number}-${chapterSlug(chapter.title)}/review`}>Chapter review</Link>}
                  </div>
              </details>
              {isCurrentChapter && chapterNumber && <p className={styles.chapterNote}>Chapter overview · {chapterNodes.length} sections · {chapterRollup.percent}% complete</p>}
            </section>;
          })}
        </>}
      </>}
    </main>
  </Layout>;
}
