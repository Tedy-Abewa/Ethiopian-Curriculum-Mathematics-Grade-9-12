import {SUBJECTS} from '@site/src/data/subjects';
import {TOPICS} from '@site/src/data/topics';
import type {ProgressData, TopicProgress} from '@site/src/context/ProgressContext';

export type SubjectMetrics = {
  topicCount: number;
  estimatedMinutes: number;
  completedCount: number;
  percentComplete: number;
  mastered: boolean;
  accuracy: number | null;
  strongestTopicId: string | null;
  weakestTopicId: string | null;
};

export function getSubjectMetrics(
  subjectId: string,
  progress: ProgressData,
  gradeId?: string,
): SubjectMetrics {
  const topics = TOPICS.filter((topic) => topic.subject === subjectId && (!gradeId || topic.grade === gradeId));
  const topicProgress = topics
    .map((topic) => ({
      topic,
      progress: progress.topics[topic.id],
    }))
    .filter(
      (item): item is {topic: (typeof topics)[number]; progress: TopicProgress} =>
        item.progress !== undefined,
    );
  const completedCount = topicProgress.filter(
    (item) => item.progress.status === 'mastered',
  ).length;
  const attempted = topicProgress.filter((item) => item.progress.attempts > 0);
  const correct = attempted.reduce(
    (total, item) => total + item.progress.correctAnswers,
    0,
  );
  const attempts = attempted.reduce(
    (total, item) => total + item.progress.attempts,
    0,
  );
  const rankedTopics = [...attempted].sort(
    (left, right) =>
      right.progress.correctAnswers / right.progress.attempts -
        left.progress.correctAnswers / left.progress.attempts ||
      left.topic.title.localeCompare(right.topic.title),
  );

  return {
    topicCount: topics.length,
    estimatedMinutes: topics.reduce(
      (total, topic) => total + topic.estimatedMinutes,
      0,
    ),
    completedCount,
    percentComplete:
      topics.length === 0 ? 0 : Math.round((completedCount / topics.length) * 100),
    mastered: topics.length > 0 && completedCount === topics.length,
    accuracy: attempts === 0 ? null : Math.round((correct / attempts) * 100),
    strongestTopicId: rankedTopics[0]?.topic.id ?? null,
    weakestTopicId: rankedTopics.at(-1)?.topic.id ?? null,
  };
}

export function getSubjectById(subjectId: string) {
  return SUBJECTS.find((subject) => subject.id === subjectId);
}
