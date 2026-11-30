import Link from '@docusaurus/Link';
import {useEffect, useRef, useState, type ReactNode, type ReactElement} from 'react';
import styles from './styles.module.css';

type Props = {
  children: ReactNode;
  title?: string;
  video?: ReactNode;
  exercises?: ReactNode;
  keyPoints?: string[];
  tryHref?: string;
  tryLabel?: string;
};

export default function Section({children, title, video, exercises, keyPoints, tryHref, tryLabel = 'Try it'}: Props): ReactElement {
  const sectionRef = useRef<HTMLElement>(null);
  const [videoCount, setVideoCount] = useState(0);
  useEffect(() => {
    const updateVideoCount = () => setVideoCount(sectionRef.current?.querySelectorAll('[data-inline-watch-card="true"]').length ?? 0);
    updateVideoCount();
    const observer = new MutationObserver(updateVideoCount);
    if (sectionRef.current) observer.observe(sectionRef.current, {childList: true, subtree: true});
    return () => observer.disconnect();
  }, [children, video]);

  function scrollToVideo() {
    const card = sectionRef.current?.querySelector<HTMLElement>('[data-inline-watch-card="true"]');
    card?.scrollIntoView({behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
  }

  return <section ref={sectionRef} className={styles.section} aria-label={title ?? 'Learning section'}>
      {videoCount > 0 && <div className={styles.sectionBar}>
        <span className={styles.videoIcon} aria-hidden="true">▶</span>
        <span>{videoCount} video{videoCount === 1 ? '' : 's'} in this section</span>
        <button className="button button--secondary" type="button" onClick={scrollToVideo}>Watch this section</button>
      </div>}
    {title && <h2>{title}</h2>}
    <div>{children}</div>
    {keyPoints?.length ? <aside className={styles.keyPoints} aria-label="Key points"><h2>Key points</h2><ul>{keyPoints.map((point) => <li key={point}>{point}</li>)}</ul></aside> : null}
    {video && <div className={styles.extra}>{video}</div>}
    {exercises && <div className={styles.extra}>{exercises}</div>}
    {tryHref && <Link className="button button--primary" to={tryHref}>{tryLabel}</Link>}
  </section>;
}
