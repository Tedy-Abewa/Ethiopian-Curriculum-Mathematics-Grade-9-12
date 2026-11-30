import type {ReactElement} from 'react';
import WatchCard from '@site/src/components/WatchCard';
import {clipsForNode} from '@site/src/data/videoRegistry';
import styles from './styles.module.css';

type RescueClipsProps = {
  topicId: string;
};

export default function RescueClips({
  topicId,
}: RescueClipsProps): ReactElement | null {
  const clips = clipsForNode(topicId);
  if (clips.length === 0) {
    return null;
  }

  return (
    <section className={styles.rescue} aria-labelledby={`${topicId}-rescue-title`}>
      <h4 id={`${topicId}-rescue-title`}>Try a short refresher</h4>
      <p>These optional clips review the key idea. They do not affect progress or XP.</p>
      <div className={styles.clips}>
        {clips.map((clip) => (
          <WatchCard
            key={`${clip.label}-${clip.start}`}
            video={clip.video}
            label={clip.label}
            topicId={topicId}
            start={clip.start}
            end={clip.end}
          />
        ))}
      </div>
    </section>
  );
}
