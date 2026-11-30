import fs from 'node:fs';
import path from 'node:path';
import {ROOT, DOCS_DIR, parseFrontmatter} from './content-utils.mjs';

export const slugify = (value) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const safeId = (value) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

export function listContentFiles(directory = DOCS_DIR) {
  if (!fs.existsSync(directory)) return [];
  if (fs.statSync(directory).isFile()) return directory.endsWith('.mdx') ? [directory] : [];
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? listContentFiles(file) : entry.isFile() && entry.name.endsWith('.mdx') ? [file] : [];
  });
}

export function listChapterRoutes(directory = DOCS_DIR) {
  if (!fs.existsSync(directory) || fs.statSync(directory).isFile()) return [];
  const routes = [];
  const relative = path.relative(DOCS_DIR, directory).split(path.sep);
  const metaPath = path.join(directory, '_meta.json');
  if (relative.length === 3 && fs.existsSync(metaPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const order = Number(path.basename(directory).match(/^(\d+)-/)?.[1]);
    const title = meta.title ?? path.basename(directory).replace(/^\d+-/, '');
    if (meta.id && order) routes.push({id: meta.id, route: `/${relative[0]}/${relative[1]}/${order}-${slugify(title)}`});
  }
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    if (!entry.isDirectory()) continue;
    const child = path.join(directory, entry.name);
    routes.push(...listChapterRoutes(child));
  }
  return routes;
}

export function routeForFile(filePath) {
  const relative = path.relative(DOCS_DIR, filePath).replaceAll('\\', '/').replace(/\.mdx$/, '');
  const parts = relative.split('/');
  const numberParts = parts.slice(2).map((part) => part.match(/^(\d+)-/)?.[1]);
  if (parts.length < 4 || numberParts.some((part) => !part)) throw new Error(`Cannot derive a curriculum route from docs/${relative}.`);
  const number = numberParts.map((part) => String(Number(part))).join('-');
  const leaf = parts.at(-1).replace(/^\d+-/, '');
  return `/${parts[0]}/${parts[1]}/${number}-${leaf}`;
}

export function updateFrontmatter(filePath, fields) {
  let source = fs.readFileSync(filePath, 'utf8');
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) throw new Error(`${path.relative(ROOT, filePath)} is missing frontmatter.`);
  let front = match[1];
  for (const [key, value] of Object.entries(fields)) {
    const line = `${key}: ${JSON.stringify(String(value))}`;
    const pattern = new RegExp(`^${key}:.*$`, 'm');
    front = pattern.test(front) ? front.replace(pattern, line) : `${front}\n${line}`;
  }
  source = source.replace(match[0], `---\n${front}\n---`);
  fs.writeFileSync(filePath, source);
}

export function recordRouteRedirects(oldRoutes) {
  const redirectsPath = path.join(ROOT, 'src', 'data', 'redirects.json');
  const redirects = fs.existsSync(redirectsPath) ? JSON.parse(fs.readFileSync(redirectsPath, 'utf8')) : [];
  const byFrom = new Map(redirects.map((item) => [item.from, item]));
  for (const [from, to] of oldRoutes) {
    if (from && to && from !== to) byFrom.set(from, {from, to});
  }
  fs.writeFileSync(redirectsPath, `${JSON.stringify([...byFrom.values()], null, 2)}\n`);
}

export function refreshMovedContent(directory) {
  const files = listContentFiles(directory);
  const routes = [];
  for (const filePath of files) {
    const front = parseFrontmatter(fs.readFileSync(filePath, 'utf8')) ?? {};
    const nextRoute = routeForFile(filePath);
    if (front.slug && front.slug !== nextRoute) routes.push([front.slug, nextRoute]);
    const relative = path.relative(DOCS_DIR, filePath).split(path.sep);
    const chapterMetaPath = path.join(DOCS_DIR, relative[0], relative[1], relative[2], '_meta.json');
    const chapterTitle = fs.existsSync(chapterMetaPath)
      ? JSON.parse(fs.readFileSync(chapterMetaPath, 'utf8')).title
      : relative[2].replace(/^\d+-/, '').replaceAll('-', ' ');
    updateFrontmatter(filePath, {grade: relative[0], subject: relative[1], chapter: chapterTitle, slug: nextRoute});
  }
  recordRouteRedirects(routes);
}

export function listEntries(directory) {
  return fs.readdirSync(directory, {withFileTypes: true})
    .filter((entry) => entry.isDirectory() || (entry.isFile() && entry.name.endsWith('.mdx')))
    .map((entry) => ({entry, match: entry.name.match(/^(\d+)-(.+?)(?:\.mdx)?$/)}))
    .filter((item) => item.match);
}

export function nextOrder(directory) {
  const orders = listEntries(directory).map(({match}) => Number(match[1]));
  return Math.max(0, ...orders) + 1;
}

export function getMaxDepth() {
  const source = fs.readFileSync(path.join(ROOT, 'src', 'data', 'curriculum.ts'), 'utf8');
  return Number(source.match(/MAX_CURRICULUM_DEPTH\s*=\s*(\d+)/)?.[1] ?? 5);
}
