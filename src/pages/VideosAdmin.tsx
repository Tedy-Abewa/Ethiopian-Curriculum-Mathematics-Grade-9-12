import Head from '@docusaurus/Head';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import type {FormEvent, ReactElement} from 'react';
import {useMemo, useState} from 'react';
import {CHANNEL} from '@site/src/data/channel';
import {TOPICS} from '@site/src/data/topics';
import {ALL_VIDEOS, type VideoEntry} from '@site/src/data/videoRegistry';
import {parseYouTubeUrl} from '@site/src/data/parseYouTubeUrl.mjs';
import styles from './videosAdmin.module.css';

function youtubeUrl(video: VideoEntry) {
  return video.url || (video.videoId && !video.videoId.startsWith('PLACEHOLDER_')
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(video.label)}`);
}

function powerShellQuote(value: string) {return `'${value.replaceAll("'", "''")}'`;}

export default function VideosAdmin(): ReactElement {
  const [url, setUrl] = useState('');
  const [nodeId, setNodeId] = useState(TOPICS[0]?.id ?? '');
  const [label, setLabel] = useState('');
  const [key, setKey] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [kids, setKids] = useState<'true' | 'false' | 'unknown'>('unknown');
  const [message, setMessage] = useState('');
  const [generated, setGenerated] = useState<{command: string; snippet: string} | null>(null);
  const groupedNodes = useMemo(() => [...TOPICS].sort((a, b) => a.grade.localeCompare(b.grade) || a.subjectName.localeCompare(b.subjectName) || a.number.localeCompare(b.number)), []);

  async function copy(value: string, success: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage(success);
    } catch {
      setMessage('Clipboard access is unavailable. Select and copy the text manually.');
    }
  }

  function buildCommand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const args = [`npm run video:add -- ${powerShellQuote(url.trim())}`, '--node', powerShellQuote(nodeId)];
    if (label.trim()) args.push('--label', powerShellQuote(label.trim()));
    if (start.trim()) args.push('--start', powerShellQuote(start.trim()));
    if (end.trim()) args.push('--end', powerShellQuote(end.trim()));
    args.push('--kids', kids);
    if (key.trim()) args.push('--key', powerShellQuote(key.trim()));
    const registryKey = key.trim() || (label.trim() || parseYouTubeUrl(url).videoId || 'youtube-video').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    setGenerated({command: args.join(' '), snippet: `<WatchCard video="${registryKey}" />`});
    setMessage('Command and snippet are ready to copy. This page cannot write to the registry file.');
  }

  return <Layout>
    <Head><title>Video registry admin | Study Space</title></Head>
    <main className={styles.main}>
      <header><p className={styles.eyebrow}>Developer tools</p><h1>Video registry</h1><p>Copy commands and MDX snippets. This page cannot write files; run the command in your terminal.</p></header>
      <section className={styles.add} aria-labelledby="add-video-title">
        <h2 id="add-video-title">Add a video</h2>
        <form onSubmit={buildCommand}>
          <label>YouTube URL<input required type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://youtu.be/..." /></label>
          <label>Curriculum node<select required value={nodeId} onChange={(event) => setNodeId(event.target.value)}>{groupedNodes.map((node) => <option key={node.id} value={node.id}>{node.grade} › {node.subjectName} › {node.pathLabel}</option>)}</select></label>
          <label>Label<input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Lesson title" /></label>
          <label>Registry key<input value={key} onChange={(event) => setKey(event.target.value)} placeholder="linear-graphs" /></label>
          <label>Start<input value={start} onChange={(event) => setStart(event.target.value)} placeholder="1:30" /></label>
          <label>End<input value={end} onChange={(event) => setEnd(event.target.value)} placeholder="3:15" /></label>
          <label>Made for Kids<select value={kids} onChange={(event) => setKids(event.target.value as typeof kids)}><option value="unknown">Unknown</option><option value="true">Yes</option><option value="false">No</option></select></label>
          <button className="button button--primary" type="submit">Build command</button>
        </form>
        {generated && <div className={styles.generated}>
          <label>Command<textarea readOnly rows={3} value={generated.command} /></label><button className="button button--secondary" type="button" onClick={() => void copy(generated.command, 'Command copied.')}>Copy command</button>
          <label>MDX snippet<input readOnly value={generated.snippet} /></label><button className="button button--secondary" type="button" onClick={() => void copy(generated.snippet, 'WatchCard snippet copied.')}>Copy snippet</button>
        </div>}
        {message && <p role="status">{message}</p>}
      </section>
      <section aria-labelledby="registry-table-title">
        <h2 id="registry-table-title">Registered videos</h2>
        <div className={styles.tableWrap}><table><thead><tr><th>Thumbnail</th><th>Label and ID</th><th>Used on</th><th>Clips</th><th>Status</th><th>Kids</th><th>Transcript</th><th>Last checked</th><th>Actions</th></tr></thead><tbody>
          {ALL_VIDEOS.map((video) => {
            const usages = TOPICS.filter((topic) => video.nodes.includes(topic.id));
            const command = `npm run video:add -- ${powerShellQuote(video.url || youtubeUrl(video))} --node ${powerShellQuote(video.nodes[0] ?? '')} --key ${powerShellQuote(video.key)}`;
            return <tr key={video.key}>
              <td>{/^[A-Za-z0-9_-]{11}$/.test(video.videoId) ? <img className={styles.thumb} src={`https://i.ytimg.com/vi/${video.videoId}/mqdefault.jpg`} alt="" loading="lazy" /> : <span className={styles.thumbFallback}>No thumbnail</span>}</td>
              <td><strong>{video.label}</strong><code>{video.videoId || video.playlistId || '—'}</code><small>{video.key}</small></td>
              <td>{usages.length ? usages.map((topic) => <Link key={topic.id} to={topic.route}>{topic.grade} › {topic.subjectName} › {topic.pathLabel}</Link>) : <span>Unassigned</span>}</td>
              <td>{video.clips.length ? <ul>{video.clips.map((clip) => <li key={`${clip.label}-${clip.start}`}>{clip.label} · {clip.start}–{clip.end}</li>)}</ul> : '—'}</td>
              <td><span className={`${styles.status} ${styles[video.status]}`}>{video.status}</span>{video.replacedBy && <small>Replaced by {video.replacedBy}</small>}</td>
              <td>{video.madeForKids}</td>
              <td>{video.transcript ? 'Present' : 'Missing'}</td>
              <td>{video.lastChecked ?? 'Never'}</td>
              <td><div className={styles.actions}>
                <button className="button button--secondary" type="button" onClick={() => void copy(`<WatchCard video="${video.key}" />`, 'WatchCard snippet copied.')}>Copy WatchCard snippet</button>
                <button className="button button--secondary" type="button" onClick={() => void copy(command, 'video:add command copied.')}>Copy video:add command</button>
                <a className="button button--secondary" href={youtubeUrl(video)} target="_blank" rel="noopener noreferrer">Open on YouTube</a>
              </div></td>
            </tr>;
          })}
        </tbody></table></div>
      </section>
      <p className={styles.channel}>Default channel: <a href={CHANNEL.url} target="_blank" rel="noopener noreferrer">{CHANNEL.name}</a></p>
    </main>
  </Layout>;
}
