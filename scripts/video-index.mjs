import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseYouTubeUrl, formatYouTubeTime} from '../src/data/parseYouTubeUrl.mjs';

const ROOT = process.cwd();
const DOCS_DIR = path.join(ROOT, 'docs');
const REGISTRY_PATH = path.join(ROOT, 'src', 'data', 'videos.json');
const GENERATED_PATH = path.join(ROOT, 'src', 'data', 'videos.generated.json');
const CHANNEL_SOURCE = fs.readFileSync(path.join(ROOT, 'src', 'data', 'channel.ts'), 'utf8');
const DEFAULT_CHANNEL = CHANNEL_SOURCE.match(/name:\s*'([^']+)'/)?.[1] ?? 'YouTube';

function walkMdx(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return walkMdx(fullPath);
    return entry.isFile() && entry.name.endsWith('.mdx') ? [fullPath] : [];
  });
}

function parseScalar(value) {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {return JSON.parse(trimmed);} catch {return trimmed.slice(1, -1);}
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) return trimmed.slice(1, -1).replaceAll("''", "'");
  return trimmed;
}

export function parseVideoFrontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {id: undefined, videos: []};
  const lines = match[1].split(/\r?\n/);
  const id = parseScalar(lines.find((line) => /^id:\s*/.test(line))?.replace(/^id:\s*/, '') ?? '');
  const videos = [];
  const start = lines.findIndex((line) => /^videos:\s*$/.test(line));
  if (start >= 0) {
    let current = null;
    for (let index = start + 1; index < lines.length; index++) {
      const line = lines[index];
      if (/^\S/.test(line)) break;
      const item = line.match(/^\s+-\s+([A-Za-z][\w-]*):\s*(.*)$/);
      if (item) {
        if (current) videos.push(current);
        current = {[item[1]]: parseScalar(item[2])};
        continue;
      }
      const field = line.match(/^\s+([A-Za-z][\w-]*):\s*(.*)$/);
      if (field && current) current[field[1]] = parseScalar(field[2]);
    }
    if (current) videos.push(current);
  }
  return {id: id || undefined, videos, body: source.slice(match[0].length)};
}

function markdownOnlyLink(block) {
  const trimmed = block.trim();
  const markdown = trimmed.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/i);
  if (markdown) return {label: markdown[1].trim(), url: markdown[2]};
  const plain = trimmed.match(/^<?(https?:\/\/[^\s>]+)>?$/i);
  if (plain) return {label: '', url: plain[1]};
  return null;
}

export function collectVideoSources() {
  const registry = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
  const byIdentity = new Map(registry.map((video) => [`${video.videoId}|${video.playlistId ?? ''}`, video]));
  const discovered = new Map();
  for (const filePath of walkMdx(DOCS_DIR)) {
    const source = fs.readFileSync(filePath, 'utf8');
    const frontmatter = parseVideoFrontmatter(source);
    const register = ({url, label, start, end}) => {
      if (!url) return;
      const parsed = parseYouTubeUrl(url);
      if (!parsed.videoId && !parsed.playlistId) return;
      const identity = `${parsed.videoId ?? ''}|${parsed.playlistId ?? ''}`;
      const existing = byIdentity.get(identity) ?? discovered.get(identity);
      const cleanLabel = String(label ?? '').replace(/\s+Video\s*$/i, '').trim();
      if (existing) {
        if (frontmatter.id && !existing.nodes.includes(frontmatter.id)) existing.nodes.push(frontmatter.id);
        if (!existing.start && (start || parsed.start != null)) existing.start = formatYouTubeTime(start ?? parsed.start);
        if (!existing.end && end) existing.end = String(end);
        if (!existing.label && cleanLabel) existing.label = cleanLabel;
        return;
      }
      const stableSourceId = parsed.videoId ?? parsed.playlistId ?? 'youtube';
      const key = `auto-${createHash('sha256').update(stableSourceId).digest('hex').slice(0, 12)}`;
      const item = {
        key,
        videoId: parsed.videoId ?? '',
        url,
        label: cleanLabel || 'YouTube lesson',
        channel: DEFAULT_CHANNEL,
        ...(formatYouTubeTime(start ?? parsed.start) ? {start: formatYouTubeTime(start ?? parsed.start)} : {}),
        ...(end ? {end: String(end)} : {}),
        clips: [],
        nodes: frontmatter.id ? [frontmatter.id] : [],
        madeForKids: 'unknown',
        status: 'unchecked',
        lastChecked: null,
        addedDate: new Date().toISOString().slice(0, 10),
        ...(parsed.playlistId ? {playlistId: parsed.playlistId} : {}),
        discovered: true,
      };
      discovered.set(identity, item);
    };

    for (const item of frontmatter.videos) register(item);
    const body = frontmatter.body ?? source.replace(/^---[\s\S]*?---/, '');
    for (const paragraph of body.split(/\n\s*\n/)) {
      const link = markdownOnlyLink(paragraph);
      if (link) register(link);
    }
  }

  const merged = [...registry, ...discovered.values()];
  return merged;
}

export function generateVideoIndex() {
  const merged = collectVideoSources();
  fs.writeFileSync(GENERATED_PATH, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  return merged;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  console.log(`Generated ${path.relative(ROOT, GENERATED_PATH)} with ${generateVideoIndex().length} video(s).`);
}
