export type ParsedYouTubeUrl = {
  videoId?: string;
  start?: number;
  playlistId?: string;
};

export function parseYouTubeUrl(input: string): ParsedYouTubeUrl;
export function toYouTubeSeconds(value: string | number | undefined): number | undefined;
export function formatYouTubeTime(value: string | number | undefined): string | undefined;
export function normalizeYouTubeUrl(input: string): string;
