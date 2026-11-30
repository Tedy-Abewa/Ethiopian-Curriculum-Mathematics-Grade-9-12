export type GradeSubject = {
  subjectId: string;
  description?: string;
  accentColor?: string;
};

// Subjects are shared definitions in subjects.ts; this file controls which
// subjects appear in each grade and any grade-specific presentation.
export const CURRICULUM: Record<string, GradeSubject[]> = {
  'grade-9': [
    {subjectId: 'mathematics'},
    {subjectId: 'physics'},
    {subjectId: 'chemistry'},
  ],
  'grade-10': [
    {subjectId: 'mathematics'},
    {subjectId: 'physics'},
    {subjectId: 'chemistry'},
  ],
  'grade-11': [
    {subjectId: 'mathematics'},
    {subjectId: 'physics'},
    {subjectId: 'chemistry'},
  ],
  'grade-12': [
    {subjectId: 'mathematics'},
    {subjectId: 'physics'},
    {subjectId: 'chemistry'},
  ],
};

export const MAX_CURRICULUM_DEPTH = 5;
export type NumberDisplayFormat = 'hierarchical' | 'chapter-section';
export const NUMBER_DISPLAY_FORMAT: NumberDisplayFormat = 'hierarchical';
