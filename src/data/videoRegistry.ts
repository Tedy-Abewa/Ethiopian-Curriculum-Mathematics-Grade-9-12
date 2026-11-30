import canonicalVideos from './videos.json';
import generatedVideos from './videos.generated.json';

export type MadeForKids = 'true' | 'false' | 'unknown';
export type VideoStatus = 'ok' | 'unavailable' | 'unchecked';
export type VideoClip = {label: string; start: string; end: string};
export type VideoEntry = {
  key: string;
  videoId: string;
  url: string;
  label: string;
  channel?: string;
  start?: string;
  end?: string;
  clips: VideoClip[];
  nodes: string[];
  madeForKids: MadeForKids;
  transcript?: string;
  status: VideoStatus;
  lastChecked: string | null;
  addedDate: string;
  replacedBy?: string;
  discovered?: boolean;
  playlistId?: string;
};

export const VIDEO_REGISTRY = canonicalVideos as VideoEntry[];
export const ALL_VIDEOS = generatedVideos as VideoEntry[];

export function resolveVideo(key: string): VideoEntry | undefined {
  let current = ALL_VIDEOS.find((video) => video.key === key);
  const visited = new Set<string>();
  while (current?.replacedBy && !visited.has(current.key)) {
    visited.add(current.key);
    current = ALL_VIDEOS.find((video) => video.key === current?.replacedBy);
  }
  return current;
}

export function videosForNodes(nodeIds: string[], videos = ALL_VIDEOS): VideoEntry[] {
  const ids = new Set(nodeIds);
  return videos.filter((video) => video.nodes.some((nodeId) => ids.has(nodeId)));
}

export function clipsForNode(nodeId: string): Array<VideoClip & {video: string}> {
  return VIDEO_REGISTRY.flatMap((video) => video.nodes.includes(nodeId)
    ? video.clips.map((clip) => ({...clip, video: video.key}))
    : []);
}
