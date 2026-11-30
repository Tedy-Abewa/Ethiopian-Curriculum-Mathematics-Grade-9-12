import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {collectVideoSources, generateVideoIndex} from './video-index.mjs';
import {
  DOCS_DIR,
  listMdxFiles,
  parseFrontmatter,
  readSubjects,
} from './content-utils.mjs';

const subjects = readSubjects().sort((left, right) => left.order - right.order);
const generatedVideoIndex = collectVideoSources();
const numberingSource = fs.readFileSync(path.join(process.cwd(), 'src', 'data', 'curriculum.ts'), 'utf8');
const numberFormat = numberingSource.match(/NUMBER_DISPLAY_FORMAT:\s*NumberDisplayFormat\s*=\s*'([^']+)'/)?.[1] ?? 'hierarchical';
const production = process.argv.includes('--production');
const topics = listMdxFiles()
  .map((filePath) => {
    const source = fs.readFileSync(filePath, 'utf8');
    const frontmatter = parseFrontmatter(source);
    if (!frontmatter || (production && frontmatter.status !== 'published')) {
      return null;
    }
    const subject = subjects.find((item) => item.id === frontmatter.subject);
    const relativePath = path.relative(DOCS_DIR, filePath).replaceAll('\\', '/');
    const hierarchyParts = relativePath.replace(/\.mdx$/, '').split('/').slice(2);
    const numberParts = hierarchyParts.map((part) => part.match(/^(\d+)-/)?.[1]);
    const number = numberParts.every(Boolean)
      ? numberParts.map((part) => String(Number(part))).join('.')
      : '';
    const formattedNumber = numberFormat === 'chapter-section' && number
      ? number.split('.').map((_, index, parts) => `${index === 0 ? 'Chapter' : index === 1 ? 'Section' : 'Sub-section'} ${parts.slice(0, index + 1).join('.')}`).join(' · ')
      : number;
    const numberedTitle = hierarchyParts.map((part) => part.replace(/^\d+-/, '')).at(-1) ?? '';
    const grade = frontmatter.grade ?? relativePath.split('/')[0];
    const chapter = frontmatter.chapter ?? hierarchyParts[0]?.replace(/^\d+-/, '') ?? frontmatter.unit ?? 'Chapter';
    const chapterDirectory = path.join(DOCS_DIR, relativePath.split('/')[0], relativePath.split('/')[1], relativePath.split('/')[2]);
    const chapterMetaPath = path.join(chapterDirectory, '_meta.json');
    const chapterMeta = fs.existsSync(chapterMetaPath) ? JSON.parse(fs.readFileSync(chapterMetaPath, 'utf8')) : {};
    const sourceText = source.slice(source.indexOf('---', 4) + 3);
    const reviewMatch = source.match(/export const quizQuestions\s*=\s*(\[[\s\S]*?\]);\s*(?=\r?\n)/);
    let reviewQuestions = [];
    if (reviewMatch) {
      try {
        reviewQuestions = vm.runInNewContext(`(${reviewMatch[1]})`, Object.create(null), {timeout: 500});
      } catch {
        reviewQuestions = [];
      }
    }
    return {
      id: frontmatter.id,
      docId: [grade, frontmatter.subject, ...hierarchyParts.slice(0, -1).map((part) => part.replace(/^\d+-/, '')), frontmatter.id].join('/'),
      title: frontmatter.title,
      subject: frontmatter.subject,
      grade,
      number,
      chapter,
      chapterId: chapterMeta.id ?? `${grade}-${frontmatter.subject}-${chapter.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      chapterNumber: number.split('.')[0] ?? '',
      pathLabel: number ? `${formattedNumber} ${frontmatter.title}` : frontmatter.title,
      numberLabel: formattedNumber,
      unit: frontmatter.unit || undefined,
      estimatedMinutes: Number(frontmatter.estimatedMinutes),
      summary: frontmatter.summary,
      route: frontmatter.slug || `/${grade}/${frontmatter.subject}/${number.replaceAll('.', '-')}-${numberedTitle}`,
      status: frontmatter.status,
      order: Number(frontmatter.sidebar_position ?? 0),
      subjectName: subject?.name ?? frontmatter.subject,
      exerciseCount: [...sourceText.matchAll(/<(?:FillBlank|MCQ|WorkedExample|MiniQuiz)\b/g)].length,
      videoCount: generatedVideoIndex.filter((video) => video.nodes.includes(frontmatter.id)).length,
      keyPointCount: [...sourceText.matchAll(/keyPoints=\{/g)].length,
      reviewQuestions: Array.isArray(reviewQuestions) ? reviewQuestions : [],
    };
  })
  .filter(Boolean)
  .sort((left, right) => {
    const subjectOrder =
      subjects.find((item) => item.id === left.subject)?.order ?? 0;
    const otherSubjectOrder =
      subjects.find((item) => item.id === right.subject)?.order ?? 0;
    return (
      subjectOrder - otherSubjectOrder ||
      left.order - right.order ||
      left.title.localeCompare(right.title)
    );
  });

const sourceRoot = path.join(process.cwd(), 'src', 'data');
const gradesSource = fs.readFileSync(path.join(sourceRoot, 'grades.ts'), 'utf8');
const grades = [...gradesSource.matchAll(/\{id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*shortName:\s*'([^']+)',\s*order:\s*(\d+)(?:,\s*stageLabel:\s*'([^']+)')?\}/g)].map(([, id, name, shortName, order, stageLabel]) => ({id, name, shortName, order: Number(order), ...(stageLabel ? {stageLabel} : {})}));
const curriculumSource = fs.readFileSync(path.join(sourceRoot, 'curriculum.ts'), 'utf8');
const curriculum = {};
for (const [, gradeId, block] of curriculumSource.matchAll(/'([^']+)':\s*\[([\s\S]*?)\]/g)) {
  curriculum[gradeId] = [...block.matchAll(/subjectId:\s*'([^']+)'(?:,\s*description:\s*'([^']*)')?(?:,\s*accentColor:\s*'([^']*)')?/g)].map(([, subjectId, description, accentColor]) => ({subjectId, ...(description ? {description} : {}), ...(accentColor ? {accentColor} : {})}));
}
fs.writeFileSync(
  path.join(sourceRoot, 'topics.generated.ts'),
  `const generatedTopics = ${JSON.stringify(topics, null, 2)};\n\nexport default generatedTopics;\n`,
);
fs.writeFileSync(
  path.join(sourceRoot, 'subjects.generated.json'),
  `${JSON.stringify(subjects, null, 2)}\n`,
);

fs.writeFileSync(
  path.join(sourceRoot, 'curriculum.generated.ts'),
  `export const CURRICULUM_NODES = ${JSON.stringify(topics, null, 2)} as const;\n`,
);
fs.writeFileSync(
  path.join(sourceRoot, 'curriculum.generated.json'),
  `${JSON.stringify({grades, curriculum, nodes: topics}, null, 2)}\n`,
);
generateVideoIndex();
