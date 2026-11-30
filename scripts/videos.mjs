import fs from 'node:fs';
import path from 'node:path';
import {inflateRawSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {formatYouTubeTime, normalizeYouTubeUrl, parseYouTubeUrl} from '../src/data/parseYouTubeUrl.mjs';
import {DOCS_DIR, listMdxFiles, parseFrontmatter} from './content-utils.mjs';
import {collectVideoSources} from './video-index.mjs';

const ROOT = process.cwd();
const REGISTRY_PATH = path.join(ROOT, 'src', 'data', 'videos.json');
const CHANNEL_SOURCE = fs.readFileSync(path.join(ROOT, 'src', 'data', 'channel.ts'), 'utf8');
const DEFAULT_CHANNEL_NAME = CHANNEL_SOURCE.match(/name:\s*'([^']+)'/)?.[1] ?? 'YouTube';
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function readRegistry() {
  const value = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
  if (!Array.isArray(value)) throw new Error('src/data/videos.json must contain a list.');
  return value;
}

function writeRegistry(videos) {
  fs.writeFileSync(REGISTRY_PATH, `${JSON.stringify(videos, null, 2)}\n`, 'utf8');
}

function slugify(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'youtube-video';
}

function optionValue(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function optionHas(args, name) {
  return args.includes(name);
}

function nodeIdFromReference(reference) {
  const normalized = reference.replaceAll('\\', '/');
  const candidate = path.isAbsolute(reference) ? reference : path.resolve(ROOT, normalized.startsWith('docs/') ? normalized : path.join('docs', normalized));
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile() && candidate.endsWith('.mdx')) {
    const frontmatter = parseFrontmatter(fs.readFileSync(candidate, 'utf8'));
    if (frontmatter?.id) return frontmatter.id;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    const metaPath = path.join(candidate, '_meta.json');
    if (fs.existsSync(metaPath)) return JSON.parse(fs.readFileSync(metaPath, 'utf8')).id;
  }
  for (const filePath of listMdxFiles()) {
    const frontmatter = parseFrontmatter(fs.readFileSync(filePath, 'utf8'));
    if (frontmatter?.id === reference) return reference;
  }
  function findMeta(directory) {
    for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        const metaPath = path.join(full, '_meta.json');
        if (fs.existsSync(metaPath) && JSON.parse(fs.readFileSync(metaPath, 'utf8')).id === reference) return reference;
        const nested = findMeta(full);
        if (nested) return nested;
      }
    }
    return undefined;
  }
  if (findMeta(DOCS_DIR)) return reference;
  throw new Error(`Unknown curriculum node "${reference}". Pass a stable node id or an MDX path.`);
}

function parseCliTime(value, name) {
  if (value == null) return undefined;
  const formatted = formatYouTubeTime(value);
  if (!formatted) throw new Error(`${name} must be seconds, m:ss, or h:mm:ss.`);
  return formatted;
}

function keyFromUrl(url, label, requestedKey) {
  const candidate = requestedKey ?? slugify(label || parseYouTubeUrl(url).videoId || 'youtube-video');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(candidate)) throw new Error('--key must be a lowercase slug.');
  return candidate;
}

function addVideo({url, nodeId, label, start, end, madeForKids = 'unknown', key: requestedKey}) {
  const parsed = parseYouTubeUrl(url);
  if (!parsed.videoId && !parsed.playlistId) throw new Error(`Not a supported YouTube video or playlist URL: ${url}`);
  const videos = readRegistry();
  const key = keyFromUrl(url, label, requestedKey);
  const existingByKey = videos.find((video) => video.key === key);
  const existingById = parsed.videoId && videos.find((video) => video.videoId === parsed.videoId);
  if (existingByKey && existingById && existingByKey !== existingById) throw new Error(`The requested key and videoId belong to different registry entries.`);
  const existing = existingByKey ?? existingById;
  if (existing && existing.key !== key && requestedKey) throw new Error(`Video ID is already registered as "${existing.key}".`);
  const nodes = [...new Set([...(existing?.nodes ?? []), ...(nodeId ? [nodeId] : [])])];
  const startTime = parseCliTime(start, '--start') ?? formatYouTubeTime(parsed.start) ?? existing?.start;
  const endTime = parseCliTime(end, '--end') ?? existing?.end;
  const item = {
    ...(existing ?? {}),
    key: existing?.key ?? key,
    videoId: parsed.videoId ?? '',
    url: normalizeYouTubeUrl(url),
    label: label?.trim() || existing?.label || 'YouTube lesson',
    channel: existing?.channel || DEFAULT_CHANNEL_NAME,
    ...(startTime ? {start: startTime} : {}),
    ...(endTime ? {end: endTime} : {}),
    clips: existing?.clips ?? [],
    nodes,
    madeForKids,
    status: 'unchecked',
    lastChecked: null,
    addedDate: existing?.addedDate ?? new Date().toISOString().slice(0, 10),
    ...(parsed.playlistId ? {playlistId: parsed.playlistId} : {}),
  };
  if (existing) videos[videos.indexOf(existing)] = item;
  else videos.push(item);
  writeRegistry(videos);
  console.log(`Saved "${item.key}" (${item.videoId || 'playlist'}). URL normalized as ${normalizeYouTubeUrl(url)}.`);
  console.log(`Paste this snippet: <WatchCard video="${item.key}" />`);
}

function listVideos() {
  const videos = collectVideoSources();
  const rows = [['Key', 'Label', 'Video ID', 'Nodes', 'Status', 'Kids', 'Transcript']];
  for (const video of videos) rows.push([
    video.key,
    video.label || '—',
    video.videoId || video.playlistId || '—',
    video.nodes.join(', ') || '—',
    video.status,
    video.madeForKids,
    video.transcript ? 'yes' : 'no',
  ]);
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => String(row[column]).length)));
  console.log(rows.map((row, rowIndex) => `| ${row.map((cell, column) => String(cell).padEnd(widths[column])).join(' | ')} |${rowIndex === 0 ? `\n| ${widths.map((width) => '-'.repeat(width)).join(' | ')} |` : ''}`).join('\n'));
}

function moveVideo(args) {
  const [key, nodeRef] = args;
  if (!key || !nodeRef) throw new Error('Usage: npm run video:move -- <key> <node>');
  const nodeId = nodeIdFromReference(nodeRef);
  const videos = readRegistry();
  const video = videos.find((item) => item.key === key);
  if (!video) throw new Error(`Unknown video key "${key}".`);
  if (video.nodes.length > 1) console.warn(`Video "${key}" is currently used by ${video.nodes.length} nodes; moving replaces its node list.`);
  video.nodes = [nodeId];
  writeRegistry(videos);
  console.log(`Moved "${key}" to ${nodeId}.`);
}

function removeVideo(args) {
  const [key] = args;
  if (!key) throw new Error('Usage: npm run video:remove -- <key>');
  const videos = readRegistry();
  const video = videos.find((item) => item.key === key);
  if (!video) throw new Error(`Unknown video key "${key}".`);
  const usages = listMdxFiles().filter((file) => {
    const source = fs.readFileSync(file, 'utf8');
    return new RegExp(`<WatchCard\\b[^>]*\\bvideo=["']${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`).test(source) || new RegExp(`<PredictThenWatch\\b[^>]*\\bvideo=["']${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`).test(source);
  });
  if (usages.length) console.warn(`Warning: ${usages.length} page(s) still reference "${key}":\n${usages.map((file) => `- ${path.relative(ROOT, file)}`).join('\n')}`);
  writeRegistry(videos.filter((item) => item.key !== key));
  console.log(`Removed "${key}" from ${path.relative(ROOT, REGISTRY_PATH)}.`);
}

async function fetchOEmbed(video) {
  const endpoint = new URL('https://www.youtube.com/oembed');
  endpoint.searchParams.set('url', `https://www.youtube.com/watch?v=${video.videoId}`);
  endpoint.searchParams.set('format', 'json');
  let response;
  for (let attempt = 0; attempt < 2; attempt++) {
    response = await fetch(endpoint, {signal: AbortSignal.timeout(12000)});
    if (response.status !== 429 || attempt > 0) break;
    const wait = Math.min(Number(response.headers.get('retry-after') ?? 2), 30);
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
  }
  return response;
}

async function checkVideos() {
  const videos = readRegistry();
  const errors = [];
  const warnings = [];
  const keys = new Set();
  const ids = new Map();
  const today = new Date().toISOString().slice(0, 10);
  let checked = 0;

  // Validate the registry before making any network requests. This also makes
  // an intentional malformed-ID check deterministic and avoids checking other
  // videos against YouTube when the registry itself is invalid.
  for (const video of videos) {
    if (!video.key || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(video.key)) errors.push(`Invalid video key "${video.key ?? ''}".`);
    if (keys.has(video.key)) errors.push(`Duplicate video key "${video.key}".`);
    keys.add(video.key);
    const placeholder = String(video.videoId ?? '').startsWith('PLACEHOLDER_');
    const playlistOnly = !video.videoId && /^[A-Za-z0-9_-]{10,}$/.test(video.playlistId ?? '');
    if ((!video.videoId && !playlistOnly) || (video.videoId && !VIDEO_ID_RE.test(video.videoId) && !placeholder)) errors.push(`${video.key}: videoId must contain exactly 11 URL-safe characters.`);
    if (video.videoId && ids.has(video.videoId)) errors.push(`${video.key}: duplicate videoId also used by "${ids.get(video.videoId)}".`);
    if (video.videoId) ids.set(video.videoId, video.key);
    if (!video.label?.trim()) errors.push(`${video.key}: missing label.`);
    if (!Array.isArray(video.nodes)) errors.push(`${video.key}: nodes must be an array.`);
    if (!['true', 'false', 'unknown'].includes(video.madeForKids)) errors.push(`${video.key}: invalid Made for Kids value.`);
    if (!['ok', 'unavailable', 'unchecked'].includes(video.status)) errors.push(`${video.key}: invalid status.`);
    if (!video.transcript) warnings.push(`${video.key}: transcript is missing.`);
    if (video.madeForKids === 'unknown') warnings.push(`${video.key}: Made for Kids is unknown; watch tracking remains off.`);
    if (placeholder) warnings.push(`${video.key}: replace the authoring placeholder with an 11-character YouTube ID.`);
    if (video.replacedBy && !videos.some((item) => item.key === video.replacedBy)) errors.push(`${video.key}: replacement key "${video.replacedBy}" does not exist.`);
  }

  if (errors.length) {
    writeRegistry(videos);
    for (const warning of [...new Set(warnings)]) console.warn(`Warning: ${warning}`);
    for (const error of errors) console.error(`Error: ${error}`);
    console.log('Availability checks skipped until registry errors are fixed.');
    process.exitCode = 1;
    return;
  }

  const checkedKeys = new Set();
  for (const video of videos) {
    if (String(video.videoId ?? '').startsWith('PLACEHOLDER_')) {
      warnings.push(`${video.key}: replace the authoring placeholder with an 11-character YouTube ID before checking availability.`);
      continue;
    }
    if (!video.videoId) {
      warnings.push(`${video.key}: playlist-only entry has no video ID to check with oEmbed.`);
      continue;
    }
    if (!VIDEO_ID_RE.test(video.videoId)) continue;
    if (!video.replacedBy && !checkedKeys.has(video.videoId)) {
      try {
        const response = await fetchOEmbed(video);
        video.lastChecked = today;
        if (response.ok) {
          video.status = 'ok';
          console.log(`${video.key}: available.`);
        } else if ([400, 401, 403, 404, 410].includes(response.status)) {
          video.status = 'unavailable';
          errors.push(`${video.key}: YouTube oEmbed returned ${response.status}; video is private, removed, or unavailable.`);
        } else {
          video.status = 'unchecked';
          warnings.push(`${video.key}: YouTube oEmbed returned ${response.status}; status remains unchecked.`);
        }
      } catch (error) {
        video.lastChecked = today;
        video.status = 'unchecked';
        warnings.push(`${video.key}: could not reach YouTube oEmbed (${error instanceof Error ? error.message : 'network error'}); status remains unchecked.`);
      }
      checkedKeys.add(video.videoId);
      checked++;
      await new Promise((resolve) => setTimeout(resolve, 1100));
    }
  }
  writeRegistry(videos);
  console.log(`Checked ${checked} video(s).`);
  for (const warning of [...new Set(warnings)]) console.warn(`Warning: ${warning}`);
  for (const error of errors) console.error(`Error: ${error}`);
  if (errors.length) process.exitCode = 1;
}

function decodeXml(value) {
  return value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

function readZipEntry(buffer, requestedName) {
  const eocd = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('The supplied file is not a readable DOCX/ZIP archive.');
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  for (let index = 0; index < count; index++) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error('DOCX central directory is malformed.');
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    if (name === requestedName) {
      const localNameLength = buffer.readUInt16LE(localOffset + 26);
      const localExtraLength = buffer.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
      if (method === 0) return compressed.toString('utf8');
      if (method === 8) return inflateRawSync(compressed).toString('utf8');
      throw new Error(`Unsupported DOCX compression method ${method}.`);
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return '';
}

function extractDocxLinks(filePath) {
  const buffer = fs.readFileSync(filePath);
  const xml = readZipEntry(buffer, 'word/document.xml');
  const rels = readZipEntry(buffer, 'word/_rels/document.xml.rels');
  const relations = new Map();
  for (const match of rels.matchAll(/<Relationship\b([^>]+)\/?\s*>/g)) {
    const attrs = Object.fromEntries([...match[1].matchAll(/([\w:]+)="([^"]*)"/g)].map(([, name, value]) => [name, decodeXml(value)]));
    if (attrs.Type?.endsWith('/hyperlink') && attrs.TargetMode === 'External') relations.set(attrs.Id, attrs.Target);
  }
  const links = [];
  for (const match of xml.matchAll(/<w:hyperlink\b([^>]*)>([\s\S]*?)<\/w:hyperlink>/g)) {
    const relationId = match[1].match(/r:id="([^"]+)"/)?.[1];
    const url = relationId ? relations.get(relationId) : undefined;
    if (!url) continue;
    const label = decodeXml([...match[2].matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)].map(([, text]) => text).join('')).trim();
    if (parseYouTubeUrl(url).videoId || parseYouTubeUrl(url).playlistId) links.push({url, label});
  }
  for (const match of xml.matchAll(/https?:\/\/[^\s"'<>&]+/g)) {
    const url = decodeXml(match[0]).replace(/[.,;]+$/, '');
    if ((parseYouTubeUrl(url).videoId || parseYouTubeUrl(url).playlistId) && !links.some((link) => link.url === url)) links.push({url, label: ''});
  }
  return links;
}

function placeWatchCardsAtSourcePosition(nodeId, importedVideos) {
  const pagePath = listMdxFiles().find((filePath) => parseFrontmatter(fs.readFileSync(filePath, 'utf8'))?.id === nodeId);
  if (!pagePath) return;
  let source = fs.readFileSync(pagePath, 'utf8');
  let placed = 0;
  const uniqueVideos = new Map(importedVideos.map((item) => [item.key, item]));
  for (const video of uniqueVideos.values()) {
    const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const keyPattern = escapeRegExp(video.key);
    const alreadyPlaced = new RegExp(`<WatchCard\\b[^>]*\\bvideo=["']${keyPattern}["']`).test(source);
    const snippet = `<WatchCard video="${video.key}" layout="compact" />`;
    const label = String(video.label ?? '').replace(/\s+Video\s*$/i, '').trim();
    const normalizedLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const lines = source.split(/(?<=\n)/);
    const markerIndex = lines.findIndex((line) => {
      if (!/Video reference in the source:/i.test(line)) return false;
      return normalizedLabel && line.toLowerCase().replace(/[^a-z0-9]+/g, ' ').includes(normalizedLabel);
    });
    if (alreadyPlaced && markerIndex < 0) continue;
    if (markerIndex >= 0) {
      const newline = lines[markerIndex].endsWith('\r\n') ? '\r\n' : lines[markerIndex].endsWith('\n') ? '\n' : '';
      lines[markerIndex] = `${alreadyPlaced ? '' : snippet}${newline}`;
      source = lines.join('');
      placed++;
      continue;
    }

    const escapedUrl = escapeRegExp(video.url);
    const linkParagraph = new RegExp(`(^|\\n\\s*\\n)(\\s*(?:\\[[^\\]]+\\]\\(\\s*${escapedUrl}\\s*\\)|<?${escapedUrl}>?)\\s*)(?=\\n\\s*\\n|$)`, 'i');
    const match = source.match(linkParagraph);
    if (match) {
      source = source.replace(linkParagraph, `${match[1]}${snippet}`);
      placed++;
      continue;
    }
    console.warn(`Warning: could not find the original MDX position for "${label || video.key}"; added it to the registry only. Place its WatchCard beside the matching heading or paragraph.`);
  }
  if (placed) {
    fs.writeFileSync(pagePath, source, 'utf8');
    console.log(`Placed ${placed} WatchCard snippet(s) in their matching MDX positions in ${path.relative(ROOT, pagePath)}.`);
  }
}
function importDocx(args) {
  const source = args.find((arg) => !arg.startsWith('--'));
  if (!source) throw new Error('Usage: npm run import:docx -- <file.docx> [--node <id-or-path>]');
  const filePath = path.resolve(source);
  if (!fs.existsSync(filePath)) throw new Error(`DOCX file not found: ${source}`);
  const nodeRef = optionValue(args, '--node');
  const nodeId = nodeRef ? nodeIdFromReference(nodeRef) : undefined;
  const links = extractDocxLinks(filePath);
  const videos = readRegistry();
  let imported = 0;
  const importedVideos = [];
  for (const link of links) {
    const parsed = parseYouTubeUrl(link.url);
    const label = link.label.replace(/\s+Video\s*$/i, '').trim() || 'YouTube lesson';
    const key = keyFromUrl(link.url, label);
    const existing = videos.find((video) => video.videoId === (parsed.videoId ?? '') && video.playlistId === parsed.playlistId);
    const item = existing ?? {
      key: videos.some((video) => video.key === key) ? `${key}-${(parsed.videoId ?? parsed.playlistId).slice(-4).toLowerCase()}` : key,
      videoId: parsed.videoId ?? '',
      url: link.url,
      label,
      channel: DEFAULT_CHANNEL_NAME,
      ...(parsed.start != null ? {start: formatYouTubeTime(parsed.start)} : {}),
      clips: [],
      nodes: [],
      madeForKids: 'unknown',
      status: 'unchecked',
      lastChecked: null,
      addedDate: new Date().toISOString().slice(0, 10),
      ...(parsed.playlistId ? {playlistId: parsed.playlistId} : {}),
    };
    if (nodeId && !item.nodes.includes(nodeId)) item.nodes.push(nodeId);
    if (!existing) videos.push(item);
    importedVideos.push(item);
    imported++;
    console.log(`${existing ? 'Updated' : 'Added'} ${item.key}: ${item.url}`);
  }
  writeRegistry(videos);
  if (nodeId && importedVideos.length) placeWatchCardsAtSourcePosition(nodeId, importedVideos);
  console.log(`Imported ${imported} YouTube link(s) from ${path.basename(filePath)}.`);
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === 'add') {
    const url = args.find((arg) => !arg.startsWith('--'));
    if (!url) throw new Error('Usage: npm run video:add -- <url> --node <node id or path> [--label <text>] [--start <time>] [--end <time>] [--kids true|false|unknown] [--key <slug>]');
    const nodeRef = optionValue(args, '--node');
    if (!nodeRef) throw new Error('video:add requires --node <node id or path>.');
    const madeForKids = optionValue(args, '--kids') ?? 'unknown';
    if (!['true', 'false', 'unknown'].includes(madeForKids)) throw new Error('--kids must be true, false, or unknown.');
    addVideo({url, nodeId: nodeIdFromReference(nodeRef), label: optionValue(args, '--label'), start: optionValue(args, '--start'), end: optionValue(args, '--end'), madeForKids, key: optionValue(args, '--key')});
  } else if (command === 'list') listVideos();
  else if (command === 'move') moveVideo(args);
  else if (command === 'remove') removeVideo(args);
  else if (command === 'check') await checkVideos();
  else if (command === 'import-docx') importDocx(args);
  else throw new Error('Choose add, list, move, remove, check, or import-docx.');
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
