import fs from 'node:fs';
import path from 'node:path';
import {
  DOCS_DIR,
  SUBJECTS_FILE,
  listMdxFiles,
  parseFrontmatter,
  readSubjects,
} from './content-utils.mjs';

const errors = [];
const warnings = [];
const subjects = readSubjects();
const knownSubjects = new Set(subjects.map((subject) => subject.id));
const seenTopicIds = new Map();
const topicReports = [];
const docs = listMdxFiles();

if (docs.length === 0) {
  errors.push('No topic .mdx files were found in docs/.');
}

for (const filePath of docs) {
  const source = fs.readFileSync(filePath, 'utf8');
  const frontmatter = parseFrontmatter(source);
  const relativePath = path.relative(DOCS_DIR, filePath).replaceAll('\\', '/');
  if (!frontmatter) {
    errors.push(`${relativePath}: missing YAML frontmatter.`);
    continue;
  }

  for (const requiredField of [
    'id',
    'title',
    'subject',
    'estimatedMinutes',
    'summary',
    'status',
  ]) {
    if (!frontmatter[requiredField]) {
      errors.push(`${relativePath}: missing required frontmatter "${requiredField}".`);
    }
  }

  if (frontmatter.subject && !knownSubjects.has(frontmatter.subject)) {
    errors.push(
      `${relativePath}: unknown subject id "${frontmatter.subject}". Use an id from src/data/subjects.ts.`,
    );
  }

  if (
    frontmatter.status &&
    !['draft', 'review', 'published'].includes(frontmatter.status)
  ) {
    errors.push(`${relativePath}: status must be draft, review, or published.`);
  }

  const estimatedMinutes = Number(frontmatter.estimatedMinutes);
  if (!Number.isFinite(estimatedMinutes) || estimatedMinutes < 1) {
    errors.push(`${relativePath}: estimatedMinutes must be a positive number.`);
  }

  if (frontmatter.id) {
    const firstPath = seenTopicIds.get(frontmatter.id);
    if (firstPath) {
      errors.push(
        `${relativePath}: duplicate topic id "${frontmatter.id}" (also used by ${firstPath}).`,
      );
    } else {
      seenTopicIds.set(frontmatter.id, relativePath);
    }
  }

  const hasExercise = /<(?:FillBlank|MCQ|WorkedExample)\b/.test(source);
  if (!hasExercise) {
    errors.push(`${relativePath}: add at least one FillBlank, MCQ, or WorkedExample.`);
  }

  const imageTags = [
    ...source.matchAll(/<Images\b[\s\S]*?\/>/g),
    ...source.matchAll(/<img\b[^>]*>/g),
  ];
  for (const [imageTag] of imageTags) {
    const imageObjects = imageTag.matchAll(
      /\{\s*src\s*:\s*(['"])[^'"]+\1([\s\S]*?)\}/g,
    );
    for (const [, , attributes] of imageObjects) {
      if (!/\balt\s*:\s*(['"])[^'"]+\1/.test(attributes)) {
        errors.push(`${relativePath}: every gallery image needs non-empty alt text.`);
      }
    }
    if (/<img\b/.test(imageTag) && !/\balt\s*=\s*(['"])[^'"]*\1/.test(imageTag)) {
      errors.push(`${relativePath}: every img element needs an alt attribute.`);
    }
  }
  if (/!\[\s*\]\(/.test(source)) {
    errors.push(`${relativePath}: markdown images need descriptive alt text.`);
  }

  const videoCount = [...source.matchAll(/<(?:WatchCard|PredictThenWatch)\b/g)].length;
  if (videoCount === 0) {
    warnings.push(`${relativePath}: no video cards are included.`);
  }
  topicReports.push({
    id: frontmatter.id ?? '',
    title: frontmatter.title ?? path.basename(filePath, '.mdx'),
    subject: frontmatter.subject ?? '',
    unit: frontmatter.unit ?? '',
    status: frontmatter.status ?? 'draft',
    videoCount,
    exerciseCount: [...source.matchAll(/<(?:FillBlank|MCQ|WorkedExample|MiniQuiz)\b/g)]
      .length,
    warnings: videoCount === 0 ? ['No video cards'] : [],
  });
}

if (!fs.existsSync(SUBJECTS_FILE)) {
  errors.push('Missing src/data/subjects.ts.');
}
for (const subject of subjects) {
  if (!subject.id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(subject.id)) {
    errors.push(`Invalid subject id "${subject.id ?? ''}" in src/data/subjects.ts.`);
  }
  if (!/^#[0-9A-Fa-f]{6}$/.test(subject.accentColor ?? '')) {
    errors.push(`${subject.id}: accentColor must be a six-digit hex colour.`);
  }
  if (!/^#[0-9A-Fa-f]{6}$/.test(subject.softBackgroundColor ?? '')) {
    errors.push(`${subject.id}: softBackgroundColor must be a six-digit hex colour.`);
  }
}
if (new Set(subjects.map((subject) => subject.id)).size !== subjects.length) {
  errors.push('src/data/subjects.ts: subject ids must be unique.');
}
if (new Set(subjects.map((subject) => subject.order)).size !== subjects.length) {
  errors.push('src/data/subjects.ts: subject order values must be unique.');
}

const videosPath = path.join(process.cwd(), 'src', 'constants', 'videos.ts');
const videosSource = fs.readFileSync(videosPath, 'utf8');
const videoLibraryStart = videosSource.indexOf('export const VIDEO_LIBRARY = {');
const videoLibraryEnd = videosSource.indexOf('} satisfies Record<string, VideoDefinition>;', videoLibraryStart);
if (videoLibraryStart === -1 || videoLibraryEnd === -1) {
  errors.push('src/constants/videos.ts: could not read VIDEO_LIBRARY.');
} else {
  const videoLibrary = videosSource.slice(videoLibraryStart, videoLibraryEnd);
  const videoEntries = [
    ...videoLibrary.matchAll(/^\s{2}[A-Za-z]\w*:\s*\{([\s\S]*?)^\s{2}\},?\s*$/gm),
  ];
  for (const [, entry] of videoEntries) {
    const id = entry.match(/^\s*id:\s*'([^']*)'/m)?.[1];
    const label = entry.match(/^\s*label:\s*'([^']*)'/m)?.[1] ?? 'unnamed video';
    const hasFlag = /^\s*madeForKids:\s*(?:true|false)\s*,?\s*$/m.test(entry);
    if (!id || (!/^[A-Za-z0-9_-]{11}$/.test(id) && !/^PLACEHOLDER_[A-Z0-9_]+$/.test(id))) {
      errors.push(`Video "${label}" has a malformed YouTube ID in src/constants/videos.ts.`);
    }
    if (!hasFlag) {
      errors.push(`Video "${label}" must declare madeForKids: true or false.`);
    }
  }
  if (videoEntries.length === 0) {
    errors.push('VIDEO_LIBRARY must contain at least one video with a Made for Kids flag.');
  }
}

if (errors.length > 0) {
  console.error(`Content check failed with ${errors.length} error(s):`);
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Content check passed: ${docs.length} topic(s), ${subjects.length} subject(s).`);
}

for (const warning of warnings) {
  console.warn(`Warning: ${warning}`);
}

if (process.env.WRITE_CONTENT_REPORT === '1') {
  const output = path.join(process.cwd(), 'src', 'data', 'content-report.generated.json');
  fs.writeFileSync(output, `${JSON.stringify({subjects, topics: topicReports, warnings}, null, 2)}\n`);
}
