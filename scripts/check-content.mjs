import fs from 'node:fs';
import path from 'node:path';
import {
  DOCS_DIR,
  SUBJECTS_FILE,
  listMdxFiles,
  parseFrontmatter,
  readSubjects,
  readGrades,
  readCurriculum,
} from './content-utils.mjs';
import {parseVideoFrontmatter} from './video-index.mjs';
import {parseYouTubeUrl} from '../src/data/parseYouTubeUrl.mjs';

const errors = [];
const warnings = [];
const subjects = readSubjects();
const grades = readGrades();
const curriculum = readCurriculum();
const maxDepth = Number(fs.readFileSync(path.join(process.cwd(), 'src', 'data', 'curriculum.ts'), 'utf8').match(/MAX_CURRICULUM_DEPTH\s*=\s*(\d+)/)?.[1] ?? 5);
const knownSubjects = new Set(subjects.map((subject) => subject.id));
const knownGrades = new Set(grades.map((grade) => grade.id));
const seenTopicIds = new Map();
const topicReports = [];
const docs = listMdxFiles();
const parsedDocs = [];

if (docs.length === 0) {
  errors.push('No topic .mdx files were found in docs/.');
}

for (const filePath of docs) {
  const source = fs.readFileSync(filePath, 'utf8');
  const frontmatter = parseFrontmatter(source);
  const relativePath = path.relative(DOCS_DIR, filePath).replaceAll('\\', '/');
  const pathParts = relativePath.split('/');
  if (pathParts.length < 4) {
    errors.push(`${relativePath}: orphan node; use docs/<grade>/<subject>/<NN-chapter>/<NN-section>.mdx.`);
  } else {
    const [gradeId, subjectId] = pathParts;
    if (!knownGrades.has(gradeId)) errors.push(`${relativePath}: unknown grade "${gradeId}" in src/data/grades.ts.`);
    if (!knownSubjects.has(subjectId)) errors.push(`${relativePath}: unknown subject "${subjectId}" in src/data/subjects.ts.`);
    else if (!curriculum[gradeId]?.includes(subjectId)) errors.push(`${relativePath}: subject "${subjectId}" is not configured for ${gradeId} in src/data/curriculum.ts.`);
    const depth = pathParts.length - 2;
    if (depth > maxDepth) errors.push(`${relativePath}: depth ${depth} exceeds configured maxDepth ${maxDepth}.`);
    if (depth < 2) errors.push(`${relativePath}: orphan node; add a chapter folder and a section file.`);
    for (const part of pathParts.slice(2)) {
      if (!/^\d{2,}-[a-z0-9]+(?:-[a-z0-9]+)*\.?(?:mdx)?$/.test(part)) errors.push(`${relativePath}: "${part}" needs an NN-order prefix and kebab-case name.`);
    }
  }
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
  if (pathParts.length >= 2 && frontmatter.grade && frontmatter.grade !== pathParts[0]) errors.push(`${relativePath}: frontmatter grade must match folder grade "${pathParts[0]}".`);
  if (pathParts.length >= 2 && frontmatter.subject && frontmatter.subject !== pathParts[1]) errors.push(`${relativePath}: frontmatter subject must match folder subject "${pathParts[1]}".`);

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
  parsedDocs.push({relativePath, frontmatter});

  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, '');
  const youtubeParagraphs = body.split(/\n\s*\n/);
  let standaloneYouTubeLinks = 0;
  for (const paragraph of youtubeParagraphs) {
    if (!/(?:youtube\.com|youtu\.be)\//i.test(paragraph)) continue;
    const standalone = /^\s*(?:\[[^\]]+\]\(https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/[^\s)]+\)|<?https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/[^\s>]+>?)\s*$/i.test(paragraph);
    if (standalone) {
      standaloneYouTubeLinks++;
    } else if (!/^\s*<(?:WatchCard|PredictThenWatch)\b/.test(paragraph)) {
      warnings.push(`${relativePath}: inline YouTube link found; put it on its own paragraph to convert it to a WatchCard.`);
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

  const frontmatterVideoCount = Array.isArray(frontmatter.videos) ? frontmatter.videos.length : 0;
  const videoCount = [...source.matchAll(/<(?:WatchCard|PredictThenWatch)\b/g)].length + standaloneYouTubeLinks + frontmatterVideoCount;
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

const metaNodes = [];
function collectNodeMetadata(directory) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const directoryParts = path.relative(DOCS_DIR, fullPath).split(path.sep);
      if (directoryParts.length === 3 && !fs.existsSync(path.join(fullPath, '_meta.json'))) {
        errors.push(`${path.relative(DOCS_DIR, fullPath).replaceAll('\\', '/')}: chapter is missing _meta.json with a stable id and metadata.`);
      }
      collectNodeMetadata(fullPath);
    }
    if (entry.isFile() && entry.name === '_meta.json') {
      try {
        const meta = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
        const relativePath = path.relative(DOCS_DIR, fullPath).replaceAll('\\', '/');
        for (const field of ['id', 'title', 'status', 'estimatedMinutes', 'summary']) {
          if (!meta[field]) errors.push(`${relativePath}: chapter metadata is missing "${field}".`);
        }
        if (!Number.isFinite(Number(meta.estimatedMinutes)) || Number(meta.estimatedMinutes) < 1) errors.push(`${relativePath}: estimatedMinutes must be a positive number.`);
        if (meta.status && !['draft', 'review', 'published'].includes(meta.status)) errors.push(`${relativePath}: status must be draft, review, or published.`);
        if (meta.id) {
          const previous = seenTopicIds.get(meta.id);
          if (previous) errors.push(`${relativePath}: duplicate node id "${meta.id}" (also used by ${previous}).`);
          else seenTopicIds.set(meta.id, relativePath);
        }
        metaNodes.push({id: meta.id, relativePath, meta});
      } catch {
        errors.push(`${path.relative(DOCS_DIR, fullPath).replaceAll('\\', '/')}: invalid JSON chapter metadata.`);
      }
    }
  }
}
collectNodeMetadata(DOCS_DIR);
const ids = new Set([...parsedDocs.map(({frontmatter}) => frontmatter.id), ...metaNodes.map(({id}) => id)].filter(Boolean));
for (const {relativePath, frontmatter} of parsedDocs) {
  for (const relation of ['prerequisites', 'related']) {
    const value = frontmatter[relation];
    if (!value) continue;
    const references = value.replace(/^\[|\]$/g, '').split(',').map((item) => item.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    for (const id of references) if (!ids.has(id)) errors.push(`${relativePath}: ${relation} references unknown node id "${id}".`);
  }
}

function validateOrderPrefixes(directory, relative = '') {
  if (!fs.existsSync(directory)) return;
  const entries = fs.readdirSync(directory, {withFileTypes: true}).filter((entry) => entry.isDirectory() || (entry.isFile() && entry.name.endsWith('.mdx')));
  if (relative.split('/').filter(Boolean).length >= 2 && entries.length) {
    const numberedEntries = entries.filter((entry) => {
      if (!entry.isDirectory()) return true;
      const sameNamedDocument = path.join(directory, `${entry.name}.mdx`);
      return !fs.existsSync(sameNamedDocument);
    });
    const numbered = numberedEntries.map((entry) => ({entry, order: Number(entry.name.match(/^(\d+)-/)?.[1])}));
    const seen = new Set();
    for (const {entry, order} of numbered) {
      if (!Number.isInteger(order) || order < 1) errors.push(`${relative}/${entry.name}: missing valid NN-order prefix.`);
      if (seen.has(order)) errors.push(`${relative}: duplicate order prefix ${order}.`);
      seen.add(order);
    }
    const orders = [...seen].sort((a, b) => a - b);
    orders.forEach((order, index) => {if (order !== index + 1) errors.push(`${relative}: numbering gap; expected ${String(index + 1).padStart(2, '0')}- after ${String(orders[index - 1] ?? 0).padStart(2, '0')}- . Run npm run renumber -- ${relative}.`);});
  }
  for (const entry of entries) if (entry.isDirectory()) {
    if (relative.split('/').filter(Boolean).length >= 3 && !fs.existsSync(path.join(directory, `${entry.name}.mdx`))) {
      errors.push(`${relative}/${entry.name}: section folder needs a same-named .mdx overview with stable id and metadata.`);
    }
    validateOrderPrefixes(path.join(directory, entry.name), `${relative}/${entry.name}`);
  }
}
for (const grade of grades) validateOrderPrefixes(path.join(DOCS_DIR, grade.id), grade.id);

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

const videosPath = path.join(process.cwd(), 'src', 'data', 'videos.json');
let videoRegistry = [];
try {
  videoRegistry = JSON.parse(fs.readFileSync(videosPath, 'utf8'));
  if (!Array.isArray(videoRegistry)) throw new Error('expected an array');
} catch {
  errors.push('src/data/videos.json: expected a valid JSON array.');
}
const videoKeys = new Set();
const videoIds = new Map();
for (const video of videoRegistry) {
  const label = video.label || video.key || 'unnamed video';
  if (!video.key || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(video.key)) errors.push(`Video "${label}" has an invalid registry key.`);
  if (videoKeys.has(video.key)) errors.push(`Duplicate video key "${video.key}" in src/data/videos.json.`);
  videoKeys.add(video.key);
  const placeholder = typeof video.videoId === 'string' && video.videoId.startsWith('PLACEHOLDER_') && video.status === 'unchecked';
  const playlistOnly = !video.videoId && /^[A-Za-z0-9_-]{10,}$/.test(video.playlistId ?? '');
  if ((!video.videoId && !playlistOnly) || (video.videoId && !/^[A-Za-z0-9_-]{11}$/.test(video.videoId) && !placeholder)) errors.push(`Video "${label}" has a malformed videoId in src/data/videos.json.`);
  if (video.videoId && videoIds.has(video.videoId)) errors.push(`Video "${label}" duplicates videoId from "${videoIds.get(video.videoId)}".`);
  if (video.videoId) videoIds.set(video.videoId, video.key);
  if (!video.label?.trim()) errors.push(`Video "${video.key}" is missing a label.`);
  if (!['true', 'false', 'unknown'].includes(video.madeForKids)) errors.push(`Video "${label}" has an invalid madeForKids value.`);
  if (!['ok', 'unavailable', 'unchecked'].includes(video.status)) errors.push(`Video "${label}" has an invalid status.`);
  if (!Array.isArray(video.nodes)) errors.push(`Video "${label}" must have a nodes array.`);
  else for (const nodeId of video.nodes) if (!ids.has(nodeId)) errors.push(`Video "${label}" references unknown curriculum node "${nodeId}".`);
  if (!video.transcript) warnings.push(`Video "${label}" has no transcript.`);
  if (video.madeForKids === 'unknown') warnings.push(`Video "${label}" has unknown Made for Kids status; watch tracking is disabled.`);
  if (placeholder) warnings.push(`Video "${label}" still has its authoring placeholder ID.`);
  if (video.replacedBy && !videoKeys.has(video.replacedBy) && !videoRegistry.some((item) => item.key === video.replacedBy)) errors.push(`Video "${label}" references unknown replacement key "${video.replacedBy}".`);
}
for (const filePath of docs) {
  const source = fs.readFileSync(filePath, 'utf8');
  for (const match of source.matchAll(/<(?:WatchCard|PredictThenWatch)\b[^>]*\bvideo=["']([^"']+)["']/g)) {
    if (!videoKeys.has(match[1])) errors.push(`${path.relative(DOCS_DIR, filePath).replaceAll('\\', '/')}: unknown video registry key "${match[1]}".`);
  }
}

function normalizeHeadingText(value) {
  return value.replace(/\{#.*?\}/g, '').replace(/[`*_~]/g, '').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase();
}
for (const {relativePath} of parsedDocs) {
  const filePath = path.join(DOCS_DIR, relativePath);
  const source = fs.readFileSync(filePath, 'utf8');
  const {videos: frontmatterVideos, body = ''} = parseVideoFrontmatter(source);
  if (frontmatterVideos.length === 0) continue;
  const headings = [...body.matchAll(/^#{1,6}\s+(.+?)\s*$/gm)].map(([, title]) => ({raw: title, normalized: normalizeHeadingText(title)}));
  for (const video of frontmatterVideos) {
    if (!video.label || !video.url) continue;
    const label = normalizeHeadingText(video.label);
    const heading = headings.find((item) => item.normalized && (label.includes(item.normalized) || item.normalized.includes(label)));
    if (!heading) continue;
    const parsed = parseYouTubeUrl(video.url);
    const inlineMatch = [...body.matchAll(/<(?:WatchCard|PredictThenWatch)\b([^>]*)\/?\s*>/g)].some(([, attributes]) => {
      const keyed = attributes.match(/\bvideo=["']([^"']+)["']/)?.[1];
      const directId = attributes.match(/\bid=["']([^"']+)["']/)?.[1];
      const directUrl = attributes.match(/\burl=["']([^"']+)["']/)?.[1];
      const registryMatch = keyed && videoRegistry.find((entry) => entry.key === keyed);
      const directParsed = directUrl ? parseYouTubeUrl(directUrl) : {};
      return (parsed.videoId && (directId === parsed.videoId || registryMatch?.videoId === parsed.videoId || directParsed.videoId === parsed.videoId)) || (parsed.playlistId && (registryMatch?.playlistId === parsed.playlistId || directParsed.playlistId === parsed.playlistId));
    });
    const rawLinkInline = (parsed.videoId && body.includes(parsed.videoId)) || (parsed.playlistId && body.includes(parsed.playlistId));
    if (!inlineMatch && !rawLinkInline) warnings.push(`${relativePath}: frontmatter video "${video.label}" mentions heading "${heading.raw}"; consider placing its WatchCard directly under that heading.`);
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
