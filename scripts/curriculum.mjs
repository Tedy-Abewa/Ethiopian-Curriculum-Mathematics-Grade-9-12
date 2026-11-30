import fs from 'node:fs';
import path from 'node:path';
import {ROOT, DOCS_DIR, parseFrontmatter, readSubjects} from './content-utils.mjs';
import {getMaxDepth, listChapterRoutes, listEntries, nextOrder, recordRouteRedirects, refreshMovedContent, safeId, slugify} from './curriculum-authoring.mjs';

const [command, ...args] = process.argv.slice(2);
const gradeFile = path.join(ROOT, 'src', 'data', 'grades.ts');
const curriculumFile = path.join(ROOT, 'src', 'data', 'curriculum.ts');
const gradeSource = fs.readFileSync(gradeFile, 'utf8');
const curriculumSource = fs.readFileSync(curriculumFile, 'utf8');
const grades = [...gradeSource.matchAll(/\{id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*shortName:\s*'([^']+)',\s*order:\s*(\d+)/g)].map(([, id, name, shortName, order]) => ({id, name, shortName, order: Number(order)}));
const isInsideDocs = (candidate) => {
  const relative = path.relative(DOCS_DIR, candidate);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
};
const resolveDocsPath = (value) => {
  const candidate = path.resolve(ROOT, value);
  if (!isInsideDocs(candidate)) throw new Error(`Path must be inside docs/: ${value}`);
  return candidate;
};
const requireGradeSubject = (gradeId, subjectId) => {
  if (!grades.some((grade) => grade.id === gradeId)) throw new Error(`Unknown grade "${gradeId}". Add it with new:grade first.`);
  const block = curriculumSource.match(new RegExp(`['"]${gradeId}['"]\\s*:\\s*\\[([\\s\\S]*?)\\]`))?.[1] ?? '';
  if (!new RegExp(`subjectId:\\s*['"]${subjectId}['"]`).test(block)) throw new Error(`Subject "${subjectId}" is not configured for ${gradeId}. Add it with new:subject first.`);
};
const writeCategory = (directory, label, position) => fs.writeFileSync(path.join(directory, '_category_.json'), `${JSON.stringify({label, position}, null, 2)}\n`);

if (command === 'new-grade') {
  const name = args.join(' ').trim();
  if (!name) throw new Error('Usage: npm run new:grade -- "Grade 13"');
  const shortName = name.match(/\d+/)?.[0] ?? name;
  const id = /^grade\s+\d+$/i.test(name)
    ? `grade-${shortName}`
    : /\bkg\b/i.test(name)
      ? 'grade-kg'
      : slugify(name);
  if (!safeId(id) || grades.some((grade) => grade.id === id)) throw new Error(`Invalid or existing grade id: ${id}`);
  const order = name.match(/\bgrade\s+(\d+)\b/i)
    ? Number(name.match(/\bgrade\s+(\d+)\b/i)[1])
    : /\bkg\b/i.test(name)
      ? 0
      : Math.max(0, ...grades.map((grade) => grade.order)) + 1;
  fs.writeFileSync(gradeFile, gradeSource.replace(/\n\];/, `\n  {id: '${id}', name: '${name.replaceAll("'", "\\'")}', shortName: '${shortName}', order: ${order}},\n];`));
  fs.writeFileSync(curriculumFile, curriculumSource.replace(/\n};\n\nexport const MAX_CURRICULUM_DEPTH/, `\n  '${id}': [],\n};\n\nexport const MAX_CURRICULUM_DEPTH`));
  fs.mkdirSync(path.join(DOCS_DIR, id), {recursive: true});
  writeCategory(path.join(DOCS_DIR, id), name, order);
  console.log(`Added ${name} (${id}) to grades.ts and curriculum.ts. Add subjects with new:subject -- ${id} "Subject".`);
} else if (command === 'new-chapter') {
  const [gradeId, subjectId, ...titleParts] = args;
  const title = titleParts.join(' ').trim();
  if (!gradeId || !subjectId || !title) throw new Error('Usage: npm run new:chapter -- <grade-id> <subject-id> "Chapter title"');
  requireGradeSubject(gradeId, subjectId);
  const subjectDir = path.join(DOCS_DIR, gradeId, subjectId);
  fs.mkdirSync(subjectDir, {recursive: true});
  const slug = slugify(title);
  const prefix = String(nextOrder(subjectDir)).padStart(2, '0');
  const directory = path.join(subjectDir, `${prefix}-${slug}`);
  if (fs.existsSync(directory)) throw new Error(`Chapter already exists: ${directory}`);
  fs.mkdirSync(directory, {recursive: true});
  writeCategory(directory, title, Number(prefix));
  fs.writeFileSync(path.join(directory, '_meta.json'), `${JSON.stringify({id: `${gradeId}-${subjectId}-${slug}`, title, status: 'draft', estimatedMinutes: 10, summary: `Chapter overview for ${title}.`, prerequisites: [], related: []}, null, 2)}\n`);
  console.log(`Created docs/${gradeId}/${subjectId}/${prefix}-${slug}/. Add a first section using new:section.`);
} else if (command === 'new-section') {
  const title = args.at(-1)?.trim();
  const parentArg = args.slice(0, -1).join(' ');
  if (!parentArg || !title) throw new Error('Usage: npm run new:section -- <parent-path> "Section title"');
  let parent = resolveDocsPath(parentArg);
  if (!fs.existsSync(parent)) throw new Error(`Parent folder does not exist: ${parentArg}`);
  if (fs.statSync(parent).isFile() && parent.endsWith('.mdx')) {
    const parentFrontmatter = parseFrontmatter(fs.readFileSync(parent, 'utf8')) ?? {};
    const sectionFolder = path.join(path.dirname(parent), path.basename(parent, '.mdx'));
    fs.mkdirSync(sectionFolder, {recursive: true});
    if (!fs.existsSync(path.join(sectionFolder, '_category_.json'))) writeCategory(sectionFolder, parentFrontmatter.title ?? path.basename(sectionFolder), 1);
    parent = sectionFolder;
  }
  if (!fs.statSync(parent).isDirectory()) throw new Error(`Parent path must be a section folder or an .mdx node: ${parentArg}`);
  const relative = path.relative(DOCS_DIR, parent).split(path.sep);
  if (relative.length < 3) throw new Error('Choose a chapter or subsection folder inside docs/<grade>/<subject>/.');
  const [gradeId, subjectId] = relative;
  requireGradeSubject(gradeId, subjectId);
  const nodeDepth = relative.length - 2 + 1;
  if (nodeDepth > getMaxDepth()) throw new Error(`Maximum curriculum depth is ${getMaxDepth()}; this section would be depth ${nodeDepth}.`);
  const order = String(nextOrder(parent)).padStart(2, '0');
  const slug = slugify(title);
  const chapter = relative[2].replace(/^\d+-/, '').replaceAll('-', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
  const id = [gradeId, subjectId, ...relative.slice(3).map((part) => part.replace(/^\d+-/, '')), slug].filter(Boolean).join('-');
  if (!safeId(id)) throw new Error(`Could not make a stable id from section title "${title}".`);
  const filePath = path.join(parent, `${order}-${slug}.mdx`);
  if (fs.existsSync(filePath)) throw new Error(`Section already exists: ${filePath}`);
  const numberParts = [...relative.slice(2), `${order}-${slug}`].map((part) => String(Number(part.match(/^(\d+)-/)?.[1] ?? 1)));
  const number = numberParts.join('-');
  const route = `/${gradeId}/${subjectId}/${number}-${slug}`;
  const subject = readSubjects().find((item) => item.id === subjectId);
  const templatePath = path.join(ROOT, 'templates', 'topic-template.mdx');
  let content = fs.readFileSync(templatePath, 'utf8');
  const replacements = {
    '{{title}}': title,
    '{{titleYaml}}': JSON.stringify(title),
    '{{topicId}}': id,
    '{{slug}}': JSON.stringify(route),
    '{{grade}}': gradeId,
    '{{subjectId}}': subjectId,
    '{{chapterYaml}}': JSON.stringify(chapter),
    '{{subjectName}}': subject?.name ?? subjectId,
    '{{unit}}': subject?.units?.[0] ?? chapter,
    '{{estimatedMinutes}}': '10',
    '{{summary}}': `Learn the key ideas in ${title}.`,
    '{{summaryYaml}}': JSON.stringify(`Learn the key ideas in ${title}.`),
  };
  for (const [placeholder, value] of Object.entries(replacements)) content = content.replaceAll(placeholder, value);
  fs.writeFileSync(filePath, content);
  console.log(`Created docs/${path.relative(DOCS_DIR, filePath).replaceAll('\\', '/')}`);
} else if (command === 'move') {
  const [fromArg, toArg] = args;
  if (!fromArg || !toArg) throw new Error('Usage: npm run move -- <from-path> <to-path>');
  const from = resolveDocsPath(fromArg);
  const oldChapterRoutes = listChapterRoutes(from);
  let to = resolveDocsPath(toArg);
  if (!fs.existsSync(from)) throw new Error(`Source does not exist: ${fromArg}`);
  if (fs.existsSync(to) && fs.statSync(to).isDirectory()) to = path.join(to, path.basename(from));
  fs.mkdirSync(path.dirname(to), {recursive: true});
  fs.renameSync(from, to);
  const newChapterRoutes = new Map(listChapterRoutes(to).map((item) => [item.id, item.route]));
  recordRouteRedirects(oldChapterRoutes.map((item) => [item.route, newChapterRoutes.get(item.id)]));
  refreshMovedContent(to);
  console.log(`Moved ${fromArg} to docs/${path.relative(DOCS_DIR, to).replaceAll('\\', '/')}; stable content IDs were preserved and route redirects recorded.`);
} else if (command === 'renumber') {
  const [parentArg] = args;
  if (!parentArg) throw new Error('Usage: npm run renumber -- <parent-path>');
  const parent = resolveDocsPath(parentArg);
  if (!fs.existsSync(parent) || !fs.statSync(parent).isDirectory()) throw new Error(`Parent folder does not exist: ${parentArg}`);
  const groups = new Map();
  const oldChapterRoutes = listChapterRoutes(parent);
  for (const item of listEntries(parent)) {
    const key = item.match[2];
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const orderedGroups = [...groups.entries()].sort(([left], [right]) => left.localeCompare(right));
  const temporary = [];
  orderedGroups.forEach(([slug, group], groupIndex) => group.forEach(({entry}, itemIndex) => {
    const extension = entry.isFile() ? '.mdx' : '';
    const temp = path.join(parent, `__renumber_${groupIndex}_${itemIndex}${extension}`);
    fs.renameSync(path.join(parent, entry.name), temp);
    temporary.push({temp, slug, extension, groupIndex});
  }));
  for (const item of temporary) {
    const order = item.groupIndex + 1;
    const finalPath = path.join(parent, `${String(order).padStart(2, '0')}-${item.slug}${item.extension}`);
    fs.renameSync(item.temp, finalPath);
    if (!item.extension && fs.existsSync(path.join(finalPath, '_category_.json'))) {
      const category = JSON.parse(fs.readFileSync(path.join(finalPath, '_category_.json'), 'utf8'));
      writeCategory(finalPath, category.label ?? item.slug, order);
    }
  }
  const newChapterRoutes = new Map(listChapterRoutes(parent).map((item) => [item.id, item.route]));
  recordRouteRedirects(oldChapterRoutes.map((item) => [item.route, newChapterRoutes.get(item.id)]));
  refreshMovedContent(parent);
  console.log(`Renumbered ${orderedGroups.length} curriculum item(s). Stable IDs were preserved and redirects recorded.`);
} else {
  throw new Error('Choose one of: new-grade, new-chapter, new-section, move, renumber.');
}

await import('./generate-content-data.mjs');
