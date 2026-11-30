import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  readSubjects,
  requireSafeSubjectId,
} from './content-utils.mjs';
import {nextOrder} from './curriculum-authoring.mjs';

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
const gradeId = 'grade-9';
const topicId = `${gradeId}-${subjectId}-${slug}`;
const curriculumSource = fs.readFileSync(path.join(ROOT, 'src', 'data', 'curriculum.ts'), 'utf8');
const gradeBlock = curriculumSource.match(/'grade-9':\s*\[([\s\S]*?)\]/)?.[1] ?? '';
if (!new RegExp(`subjectId:\\s*'${subjectId}'`).test(gradeBlock)) throw new Error(`${subject.name} is not configured for ${gradeId}. Add it with new:subject -- ${gradeId} "${subject.name}" first.`);
const subjectDirectory = path.join(ROOT, 'docs', gradeId, subjectId);
fs.mkdirSync(subjectDirectory, {recursive: true});
let chapterDirectory = fs.readdirSync(subjectDirectory, {withFileTypes: true}).filter((entry) => entry.isDirectory() && /^\d+-/.test(entry.name)).map((entry) => path.join(subjectDirectory, entry.name)).sort()[0];
if (!chapterDirectory) {
  const chapter = subject.units?.[0] ?? subject.name;
  const chapterSlug = slugify(chapter);
  chapterDirectory = path.join(subjectDirectory, `01-${chapterSlug}`);
  fs.mkdirSync(chapterDirectory, {recursive: true});
  fs.writeFileSync(path.join(chapterDirectory, '_category_.json'), `${JSON.stringify({label: chapter, position: 1}, null, 2)}\n`);
  fs.writeFileSync(path.join(chapterDirectory, '_meta.json'), `${JSON.stringify({id: `${gradeId}-${subjectId}-${chapterSlug}`, title: chapter, status: 'draft', estimatedMinutes: 10, summary: `Chapter overview for ${chapter}.`}, null, 2)}\n`);
}
const chapterName = path.basename(chapterDirectory).replace(/^\d+-/, '').replaceAll('-', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
const chapterOrder = Number(path.basename(chapterDirectory).match(/^(\d+)-/)?.[1]);
const sectionOrder = String(nextOrder(chapterDirectory)).padStart(2, '0');
const route = `/${gradeId}/${subjectId}/${String(chapterOrder)}-${sectionOrder}-${slug}`;
const topicPath = path.join(chapterDirectory, `${sectionOrder}-${slug}.mdx`);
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
  '{{slug}}': JSON.stringify(route),
  '{{grade}}': gradeId,
  '{{subjectId}}': subjectId,
  '{{chapterYaml}}': JSON.stringify(chapterName),
  '{{subjectName}}': subject.name,
  '{{unit}}': subject.units?.[0] ?? '',
  '{{estimatedMinutes}}': '10',
  '{{summary}}': `Learn the key ideas in ${title}.`,
  '{{summaryYaml}}': JSON.stringify(`Learn the key ideas in ${title}.`),
};
let content = template;
for (const [placeholder, value] of Object.entries(replacements)) {
  content = content.replaceAll(placeholder, value);
}
fs.writeFileSync(topicPath, content);

console.log(`Created docs/${path.relative(path.join(ROOT, 'docs'), topicPath).replaceAll('\\', '/')}`);
await import('./generate-content-data.mjs');
