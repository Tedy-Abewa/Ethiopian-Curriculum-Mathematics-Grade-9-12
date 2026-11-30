import {GRADES} from '@site/src/data/grades';
import {SUBJECTS} from '@site/src/data/subjects';
import {TOPICS} from '@site/src/data/topics';
import type {ProgressData} from '@site/src/context/ProgressContext';

export function gradeIdFromProfile(level: string): string {
  return GRADES.find((grade) => grade.name === level || grade.shortName === level || `Grade ${grade.shortName}` === level)?.id ?? GRADES[0]!.id;
}

export function getGradeSubjects(gradeId: string) {
  const configured = CURRICULUM[gradeId] ?? [];
  return configured
    .map((entry) => {
      const subject = SUBJECTS.find((item) => item.id === entry.subjectId);
      return subject ? {...subject, ...entry} : undefined;
    })
    .filter((subject): subject is NonNullable<typeof subject> => Boolean(subject))
    .sort((a, b) => a.order - b.order);
}

import {CURRICULUM} from '@site/src/data/curriculum';

export function compareNumbers(a: string, b: string): number {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

export function nodesForSubject(gradeId: string, subjectId: string) {
  return TOPICS.filter((topic) => topic.grade === gradeId && topic.subject === subjectId)
    .sort((a, b) => compareNumbers(a.number, b.number));
}

export function getTopicState(topicId: string, progress: ProgressData, siblings: {id: string; number?: string}[] = []) {
  const node = siblings.find((item) => item.id === topicId);
  const descendants = node?.number ? siblings.filter((item) => item.number?.startsWith(`${node.number}.`)) : [];
  if (descendants.length) return getRollup(descendants, progress).status;
  const saved = progress.topics[topicId];
  if (!saved || saved.status === 'not-started') return 'not-started';
  return saved.status === 'mastered' ? 'completed' : 'in-progress';
}

export function getRollup(nodes: {id: string; number?: string}[], progress: ProgressData) {
  const leaves = nodes.filter((node) => !node.number || !nodes.some((other) => other.number?.startsWith(`${node.number}.`)));
  const completed = leaves.filter((node) => getTopicState(node.id, progress) === 'completed').length;
  const started = nodes.some((node) => {
    const saved = progress.topics[node.id];
    return saved && saved.status !== 'not-started';
  }) ? 1 : 0;
  return {
    completed,
    started,
    total: leaves.length,
    percent: leaves.length ? Math.round((completed / leaves.length) * 100) : 0,
    status: completed === leaves.length && leaves.length ? 'completed' : started ? 'in-progress' : 'not-started',
  } as const;
}
