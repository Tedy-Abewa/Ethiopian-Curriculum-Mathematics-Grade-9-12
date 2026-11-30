import fs from 'node:fs';
import path from 'node:path';

export const ROOT = process.cwd();
export const DOCS_DIR = path.join(ROOT, 'docs');
export const SUBJECTS_FILE = path.join(ROOT, 'src', 'data', 'subjects.ts');

export function listMdxFiles(directory = DOCS_DIR) {
  if (!fs.existsSync(directory)) {
    return [];
  }

  return fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return listMdxFiles(entryPath);
    }
    return entry.isFile() && entry.name.endsWith('.mdx') ? [entryPath] : [];
  });
}

export function parseFrontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return null;
  }

  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z][\w-]*):\s*(.*?)\s*$/);
    if (!field) {
      continue;
    }
    let value = field[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    fields[field[1]] = value;
  }
  return fields;
}

function subjectField(block, field) {
  const match = block.match(new RegExp(`^\\s*${field}:\\s*'([^']*)'`, 'm'));
  return match?.[1];
}

export function readSubjects() {
  const source = fs.readFileSync(SUBJECTS_FILE, 'utf8');
  const blocks = [...source.matchAll(/^\s{2}\{\s*\r?\n([\s\S]*?)^\s{2}\},?\s*$/gm)];
  return blocks.map(([, block]) => {
    const subject = {
      id: subjectField(block, 'id'),
      name: subjectField(block, 'name'),
      icon: subjectField(block, 'icon'),
      accentColor: subjectField(block, 'accentColor'),
      softBackgroundColor: subjectField(block, 'softBackgroundColor'),
      description: subjectField(block, 'description'),
      order: Number(block.match(/^\s*order:\s*(\d+)/m)?.[1]),
    };
    const unitsMatch = block.match(/^\s*units:\s*\[([^\]]*)\]/m);
    if (unitsMatch) {
      subject.units = [...unitsMatch[1].matchAll(/'([^']*)'/g)].map(
        ([, unit]) => unit,
      );
    }
    return subject;
  });
}

export function readGrades() {
  const source = fs.readFileSync(path.join(ROOT, 'src', 'data', 'grades.ts'), 'utf8');
  return [...source.matchAll(/\{id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*shortName:\s*'([^']+)',\s*order:\s*(\d+)/g)].map(([, id, name, shortName, order]) => ({id, name, shortName, order: Number(order)}));
}

export function readCurriculum() {
  const source = fs.readFileSync(path.join(ROOT, 'src', 'data', 'curriculum.ts'), 'utf8');
  const curriculum = {};
  for (const [, gradeId, block] of source.matchAll(/'([^']+)':\s*\[([\s\S]*?)\]/g)) {
    curriculum[gradeId] = [...block.matchAll(/subjectId:\s*'([^']+)'/g)].map(([, id]) => id);
  }
  return curriculum;
}

export function requireSafeSubjectId(id) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error(`Invalid subject id "${id}". Use lowercase kebab-case.`);
  }
}
