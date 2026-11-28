import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  readSubjects,
  requireSafeSubjectId,
} from './content-utils.mjs';

function slugify(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const [subjectId, ...titleParts] = process.argv.slice(2);
const title = titleParts.join(' ').trim();
if (!subjectId || !title) {
  throw new Error('Usage: npm run new:topic -- <subject-id> "Topic title"');
}
requireSafeSubjectId(subjectId);
const subject = readSubjects().find((item) => item.id === subjectId);
if (!subject) {
  throw new Error(`Unknown subject "${subjectId}". Add it with new:subject first.`);
}

const slug = slugify(title);
requireSafeSubjectId(slug);
const topicId = `${subjectId}-${slug}`;
const topicPath = path.join(ROOT, 'docs', subjectId, `${slug}.mdx`);
if (fs.existsSync(topicPath)) {
  throw new Error(`Topic file already exists: docs/${subjectId}/${slug}.mdx`);
}

const template = fs.readFileSync(
  path.join(ROOT, 'templates', 'topic-template.mdx'),
  'utf8',
);
const replacements = {
  '{{title}}': title,
  '{{titleYaml}}': JSON.stringify(title),
  '{{topicId}}': topicId,
  '{{subjectId}}': subjectId,
  '{{subjectName}}': subject.name,
  '{{unit}}': subject.units?.[0] ?? '',
  '{{estimatedMinutes}}': '10',
  '{{summary}}': `Learn the key ideas in ${title}.`,
  '{{summaryYaml}}': JSON.stringify(`Learn the key ideas in ${title}.`),
  '{{videoKey}}': topicId.replace(/-([a-z0-9])/g, (_, character) =>
    character.toUpperCase(),
  ),
  '{{videoLabel}}': `${title} lesson`,
};
let content = template;
for (const [placeholder, value] of Object.entries(replacements)) {
  content = content.replaceAll(placeholder, value);
}
fs.writeFileSync(topicPath, content);

const videosPath = path.join(ROOT, 'src', 'constants', 'videos.ts');
const videosSource = fs.readFileSync(videosPath, 'utf8');
const insertionPoint = videosSource.indexOf(
  '} satisfies Record<string, VideoDefinition>;',
);
if (insertionPoint === -1) {
  fs.rmSync(topicPath);
  throw new Error('Could not find the VIDEO_LIBRARY insertion point.');
}
const videoKey = replacements['{{videoKey}}'];
if (new RegExp(`^\\s*${videoKey}:`, 'm').test(videosSource)) {
  fs.rmSync(topicPath);
  throw new Error(`Video entry "${videoKey}" already exists in videos.ts.`);
}
const placeholderId = `PLACEHOLDER_${topicId.replaceAll('-', '_').toUpperCase()}_VIDEO_ID`;
const videoEntry = `  ${videoKey}: {
    id: '${placeholderId}',
    label: '${replacements['{{videoLabel}}'].replaceAll("'", "\\'")}',
    topicId: '${topicId}',
    madeForKids: false,
  },
`;
fs.writeFileSync(
  videosPath,
  `${videosSource.slice(0, insertionPoint)}${videoEntry}${videosSource.slice(insertionPoint)}`,
);
console.log(`Created docs/${subjectId}/${slug}.mdx and a placeholder video entry.`);
