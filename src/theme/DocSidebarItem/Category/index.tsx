import type {ComponentProps, ReactElement, ReactNode} from 'react';
import DocSidebarItemCategoryOriginal from '@theme-original/DocSidebarItem/Category';
import {useProgress} from '@site/src/context/ProgressContext';
import {getRollup, nodesForSubject} from '@site/src/data/curriculumHelpers';
import styles from './styles.module.css';

type Props = ComponentProps<typeof DocSidebarItemCategoryOriginal>;
type CurriculumProps = {chapterId?: string; gradeId?: string; subjectId?: string};

function ChapterRing({percent, title}: {percent: number; title: string}): ReactElement {
  return <span
    className={styles.ring}
    style={{'--ring-progress': `${percent * 3.6}deg`} as React.CSSProperties}
    role="img"
    aria-label={`${title}: ${percent}% complete`}>
    <span />
  </span>;
}

export default function DocSidebarItemCategory(props: Props): ReactNode {
  const {progress} = useProgress();
  const custom = (props.item as typeof props.item & {customProps?: CurriculumProps}).customProps;
  if (!custom?.chapterId || !custom.gradeId || !custom.subjectId) {
    return <DocSidebarItemCategoryOriginal {...props} />;
  }
  const nodes = nodesForSubject(custom.gradeId, custom.subjectId).filter((node) => node.chapterId === custom.chapterId);
  const rollup = getRollup(nodes, progress);
  const title = String(props.item.label);
  const item = {
    ...props.item,
    label: <span className={styles.label}>{props.item.label}<ChapterRing percent={rollup.percent} title={title}/></span>,
  };
  return <DocSidebarItemCategoryOriginal {...props} item={item} />;
}
