import type {ReactElement} from 'react';
import WatchCard from '@site/src/components/WatchCard';
import {RESCUE_CLIPS_BY_TOPIC} from '@site/src/constants/videos';
import styles from './styles.module.css';

type RescueClipsProps = {
  topicId: string;
};

export default function RescueClips({
  topicId,
}: RescueClipsProps): ReactElement | null {
  const clips = RESCUE_CLIPS_BY_TOPIC[topicId] ?? [];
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
            id={clip.id}
            label={clip.label}
            topicId={clip.topicId}
            start={clip.start}
            end={clip.end}
            madeForKids={clip.madeForKids}
          />
        ))}
      </div>
    </section>
  );
}
