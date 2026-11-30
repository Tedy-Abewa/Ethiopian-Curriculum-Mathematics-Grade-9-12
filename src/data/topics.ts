import generatedTopics from './topics.generated';

export type TopicStatus = 'draft' | 'review' | 'published';

export type Topic = {
  id: string;
  docId: string;
  title: string;
  subjectName: string;
  subject: string;
  grade: string;
  number: string;
  numberLabel: string;
  chapter: string;
  chapterNumber: string;
  pathLabel: string;
  unit?: string;
  estimatedMinutes: number;
  summary: string;
  route: string;
  status: TopicStatus;
  order: number;
  exerciseCount: number;
  videoCount: number;
  keyPointCount: number;
  reviewQuestions: {
    id: string;
    prompt: string;
    correctOptionId: string;
    hint: string;
    explanation: string;
    options: {id: string; text: string}[];
  }[];
  chapterId: string;
};

export const TOPICS: Topic[] = generatedTopics as unknown as Topic[];
