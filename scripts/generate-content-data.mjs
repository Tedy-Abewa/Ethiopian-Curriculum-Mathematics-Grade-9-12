import fs from 'node:fs';
import path from 'node:path';
import {
  DOCS_DIR,
  listMdxFiles,
  parseFrontmatter,
  readSubjects,
} from './content-utils.mjs';

const subjects = readSubjects().sort((left, right) => left.order - right.order);
const production = process.argv.includes('--production');
const topics = listMdxFiles()
  .map((filePath) => {
    const source = fs.readFileSync(filePath, 'utf8');
    const frontmatter = parseFrontmatter(source);
    if (!frontmatter || (production && frontmatter.status !== 'published')) {
      return null;
    }
    const subject = subjects.find((item) => item.id === frontmatter.subject);
    return {
      id: frontmatter.id,
      title: frontmatter.title,
      subject: frontmatter.subject,
      unit: frontmatter.unit || undefined,
      estimatedMinutes: Number(frontmatter.estimatedMinutes),
      summary: frontmatter.summary,
      route: `/docs/${path.relative(DOCS_DIR, filePath).replaceAll('\\', '/').replace(/\.mdx$/, '')}`,
      status: frontmatter.status,
      order: Number(frontmatter.sidebar_position ?? 0),
      subjectName: subject?.name ?? frontmatter.subject,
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
fs.writeFileSync(
  path.join(sourceRoot, 'topics.generated.ts'),
  `const generatedTopics = ${JSON.stringify(topics, null, 2)};\n\nexport default generatedTopics;\n`,
);
fs.writeFileSync(
  path.join(sourceRoot, 'subjects.generated.json'),
  `${JSON.stringify(subjects, null, 2)}\n`,
);
