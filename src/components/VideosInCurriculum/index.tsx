import type {ReactElement} from 'react';
import WatchCard from '@site/src/components/WatchCard';
import type {Topic} from '@site/src/data/topics';
import {videosForNodes} from '@site/src/data/videoRegistry';
import styles from './styles.module.css';

type Props = {nodes: Topic[]; title: string};

export default function VideosInCurriculum({nodes, title}: Props): ReactElement {
  const videos = videosForNodes(nodes.map((node) => node.id));
  return <section className={styles.section} aria-labelledby="curriculum-videos-title">
    <h2 id="curriculum-videos-title">{title}</h2>
    {videos.length === 0 ? <p>No videos have been added here yet.</p> : <div className={styles.grid}>
      {videos.map((video) => <WatchCard key={video.key} video={video.key} />)}
    </div>}
  </section>;
}
