import Link from '@docusaurus/Link';
import type {ReactNode, ReactElement} from 'react';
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
  return <section className={styles.section}>
    {title && <h2>{title}</h2>}
    <div>{children}</div>
    {keyPoints?.length ? <aside className={styles.keyPoints} aria-label="Key points"><h2>Key points</h2><ul>{keyPoints.map((point) => <li key={point}>{point}</li>)}</ul></aside> : null}
    {video && <div className={styles.extra}>{video}</div>}
    {exercises && <div className={styles.extra}>{exercises}</div>}
    {tryHref && <Link className="button button--primary" to={tryHref}>{tryLabel}</Link>}
  </section>;
}
