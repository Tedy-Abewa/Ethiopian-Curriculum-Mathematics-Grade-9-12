import {useEffect, useRef, useState, type ReactNode} from 'react';
import DocItemContentOriginal from '@theme-original/DocItem/Content';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import Link from '@docusaurus/Link';
import {TOPICS} from '@site/src/data/topics';
import {GRADES} from '@site/src/data/grades';
import {compareNumbers} from '@site/src/data/curriculumHelpers';
import styles from './styles.module.css';
import {formatCurriculumNumber} from '@site/src/data/numbering';
import {useProgress} from '@site/src/context/ProgressContext';
import WatchCard from '@site/src/components/WatchCard';
import {parseYouTubeUrl} from '@site/src/data/parseYouTubeUrl.mjs';

type Props = {children: ReactNode};

export default function DocItemContent({
  children,
}: Props): ReactNode {
  const {frontMatter} = useDoc();
  const {progress, toggleBookmark} = useProgress();
  const docFrontMatter = frontMatter as typeof frontMatter & {id?: string; status?: string};
  const frontMatterVideos = (frontMatter as typeof frontMatter & {videos?: Array<{url: string; label?: string; start?: string; end?: string}>}).videos ?? [];
  const contentRef = useRef<HTMLDivElement>(null);
  const [inlineVideoIdentities, setInlineVideoIdentities] = useState<Set<string>>(() => new Set());
  const status = docFrontMatter.status;
  const label =
    status === 'draft' ? 'Draft' : status === 'review' ? 'In review' : null;
  const topic = TOPICS.find((item) => item.id === docFrontMatter.id);
  const siblings = topic ? TOPICS.filter((item) => item.grade === topic.grade && item.subject === topic.subject).sort((a, b) => compareNumbers(a.number, b.number)) : [];
  const topicIndex = topic ? siblings.findIndex((item) => item.id === topic.id) : -1;
  const previous = topicIndex > 0 ? siblings[topicIndex - 1] : undefined;
  const next = topicIndex >= 0 ? siblings[topicIndex + 1] : undefined;
  const grade = topic && GRADES.find((item) => item.id === topic.grade);
  const chapterSlug = topic?.chapter.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  useEffect(() => {
    const identities = new Set<string>();
    contentRef.current?.querySelectorAll<HTMLElement>('[data-video-identity]').forEach((card) => {
      if (card.dataset.videoIdentity) identities.add(card.dataset.videoIdentity);
    });
    setInlineVideoIdentities(identities);
  }, [children]);
  const visibleFrontMatterVideos = frontMatterVideos.filter((video) => {
    const parsed = parseYouTubeUrl(video.url);
    const identity = parsed.videoId ? `video:${parsed.videoId}` : parsed.playlistId ? `playlist:${parsed.playlistId}` : '';
    return !identity || !inlineVideoIdentities.has(identity);
  });

  return (
    <>
      {process.env.NODE_ENV !== 'production' && label && (
        <p className="topic-status-banner" role="status">
          Author preview — {label}
        </p>
      )}
      {topic && grade && <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
        <Link to={`/${topic.grade}`}>{grade.name}</Link><span aria-hidden="true">›</span>
        <Link to={`/${topic.grade}/${topic.subject}`}>{topic.subjectName}</Link><span aria-hidden="true">›</span>
        <Link to={`/${topic.grade}/${topic.subject}/${topic.chapterNumber}-${chapterSlug}`}>{topic.chapterNumber} {topic.chapter}</Link><span aria-hidden="true">›</span>
        <span aria-current="page">{formatCurriculumNumber(topic.number)} {topic.title}</span>
      </nav>}
      {topic && <div className={styles.docTools}><button className="button button--secondary" type="button" aria-pressed={(progress.bookmarkedNodeIds ?? []).includes(topic.id)} onClick={() => toggleBookmark(topic.id)}>{(progress.bookmarkedNodeIds ?? []).includes(topic.id) ? '★ Bookmarked' : '☆ Bookmark this section'}</button></div>}
      <div ref={contentRef}>
        <DocItemContentOriginal>{children}</DocItemContentOriginal>
      </div>
      {visibleFrontMatterVideos.length > 0 && <section className={styles.videosRow} aria-labelledby="frontmatter-videos-title">
        <h2 id="frontmatter-videos-title">Videos</h2>
        <div>{visibleFrontMatterVideos.map((video, index) => <WatchCard key={`${video.url}-${index}`} url={video.url} label={video.label} start={video.start} end={video.end} topicId={docFrontMatter.id} />)}</div>
      </section>}
      {topic && <nav className={styles.previousNext} aria-label="Lesson navigation">
        {previous ? <Link to={previous.route}><small>{previous.chapterNumber !== topic.chapterNumber ? 'Previous chapter' : 'Previous'}</small><span>‹ {previous.number} {previous.title}</span></Link> : <span />}
        {next ? <Link to={next.route}><small>{next.chapterNumber !== topic.chapterNumber ? 'Next chapter' : 'Next'}</small><span>{next.number} {next.title} ›</span></Link> : <span />}
      </nav>}
    </>
  );
}
