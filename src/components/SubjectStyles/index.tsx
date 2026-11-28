import type {ReactElement} from 'react';
import {SUBJECTS} from '@site/src/data/subjects';

export default function SubjectStyles(): ReactElement {
  const rules = SUBJECTS.map(
    (subject) =>
      `.subject-category--${subject.id}{--subject-accent:${subject.accentColor};}`,
  ).join('\n');

  return <style>{rules}</style>;
}
