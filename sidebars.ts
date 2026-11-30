import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';
import {GRADES} from './src/data/grades';
import {SUBJECTS} from './src/data/subjects';
import {TOPICS} from './src/data/topics';
import {formatCurriculumNumber} from './src/data/numbering';

const gradeItems = GRADES.map((grade) => {
  const subjectIds = [...new Set(TOPICS.filter((topic) => topic.grade === grade.id).map((topic) => topic.subject))];
  return {
    type: 'category' as const,
    label: grade.name,
    collapsed: true,
    items: subjectIds.flatMap((subjectId) => {
      const subject = SUBJECTS.find((item) => item.id === subjectId);
      const subjectTopics = TOPICS.filter((topic) => topic.grade === grade.id && topic.subject === subjectId);
      const chapters = [...new Map(subjectTopics.map((topic) => [`${topic.chapterNumber}:${topic.chapter}`, {number: topic.chapterNumber, title: topic.chapter}])).values()];
      return subject ? [{
        type: 'category' as const,
        label: `${subject.icon} ${subject.name}`,
        className: `subject-category subject-category--${subject.id}`,
        collapsed: true,
        items: chapters.map((chapter) => ({
          type: 'category' as const,
          label: `${formatCurriculumNumber(chapter.number)} ${chapter.title}`,
          collapsed: true,
          customProps: {chapterId: subjectTopics.find((topic) => topic.chapterNumber === chapter.number)?.chapterId, gradeId: grade.id, subjectId},
          items: subjectTopics
            .filter((topic) => topic.chapterNumber === chapter.number)
            .sort((left, right) => left.number.localeCompare(right.number, undefined, {numeric: true}))
            .map((topic) => ({
              type: 'doc' as const,
              id: topic.docId,
              label: `${formatCurriculumNumber(topic.number)} ${topic.title}`,
            })),
        })),
      }] : [];
    }),
  };
}).filter((grade) => grade.items.length > 0);

const sidebars: SidebarsConfig = {learningPath: gradeItems};
export default sidebars;
