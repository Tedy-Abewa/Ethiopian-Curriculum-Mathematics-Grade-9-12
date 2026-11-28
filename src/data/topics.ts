import generatedTopics from '@site/src/data/topics.generated';

export type TopicStatus = 'draft' | 'review' | 'published';

export type Topic = {
  id: string;
  title: string;
  subject: string;
  unit?: string;
  estimatedMinutes: number;
  summary: string;
  route: string;
  status: TopicStatus;
  order: number;
};

export const TOPICS: Topic[] = generatedTopics;
