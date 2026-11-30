export type ManagedYouTubePlayer = {pauseVideo: () => void};
export function reservePlayerActivation(): number;
export function registerPlayer(player: ManagedYouTubePlayer, activation: number): boolean;
export function playerStarted(player: ManagedYouTubePlayer): void;
export function unregisterPlayer(player: ManagedYouTubePlayer): void;
