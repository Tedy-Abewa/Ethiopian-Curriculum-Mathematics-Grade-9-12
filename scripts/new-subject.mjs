import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  SUBJECTS_FILE,
  readSubjects,
  requireSafeSubjectId,
} from './content-utils.mjs';

function slugify(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const name = process.argv.slice(2).join(' ').trim();
if (!name) {
  throw new Error('Usage: npm run new:subject -- "Subject name"');
}
const id = slugify(name);
requireSafeSubjectId(id);
const subjects = readSubjects();
if (subjects.some((subject) => subject.id === id)) {
  throw new Error(`Subject "${id}" already exists.`);
}

const colors = [
  {accent: '#A24D8F', soft: '#F9EDF6'},
  {accent: '#B85C22', soft: '#FFF1E7'},
  {accent: '#2962A3', soft: '#EAF2FC'},
  {accent: '#73521D', soft: '#F7F1E3'},
];
const color = colors[subjects.length % colors.length];
const nextOrder = Math.max(0, ...subjects.map((subject) => subject.order)) + 1;
const entry = `  {
    id: '${id}',
    name: '${name.replaceAll("'", "\\'")}',
    icon: '📘',
    accentColor: '${color.accent}',
    softBackgroundColor: '${color.soft}',
    description: 'Add a short description for ${name.replaceAll("'", "\\'")}.',
    order: ${nextOrder},
    units: [],
  },
`;

const source = fs.readFileSync(SUBJECTS_FILE, 'utf8');
const insertionPoint = source.lastIndexOf('];');
if (insertionPoint === -1) {
  throw new Error('Could not find the SUBJECTS array terminator.');
}
fs.writeFileSync(
  SUBJECTS_FILE,
  `${source.slice(0, insertionPoint)}${entry}${source.slice(insertionPoint)}`,
);

const docsDirectory = path.join(ROOT, 'docs', id);
fs.mkdirSync(docsDirectory, {recursive: true});
fs.writeFileSync(
  path.join(docsDirectory, '_category_.json'),
  `${JSON.stringify({label: name, position: nextOrder}, null, 2)}\n`,
);
console.log(`Created subject "${name}" (${id}) and docs/${id}/.`);
