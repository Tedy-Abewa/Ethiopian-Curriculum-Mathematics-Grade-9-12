/** @typedef {{pauseVideo: () => void}} ManagedYouTubePlayer */

/** @type {ManagedYouTubePlayer | undefined} */
let activePlayer;
let activationSequence = 0;

/** Pause the current player as soon as another card is selected. */
export function reservePlayerActivation() {
  const activation = ++activationSequence;
  activePlayer?.pauseVideo();
  activePlayer = undefined;
  return activation;
}

/** Register the API instance created for the latest selected card. */
export function registerPlayer(player, activation) {
  if (activation !== activationSequence) {
    player.pauseVideo();
    return false;
  }
  if (activePlayer && activePlayer !== player) activePlayer.pauseVideo();
  activePlayer = player;
  return true;
}

/** Called on the transient PLAYING event to pause any other active player. */
export function playerStarted(player) {
  if (activePlayer && activePlayer !== player) activePlayer.pauseVideo();
  activePlayer = player;
}

export function unregisterPlayer(player) {
  if (activePlayer === player) activePlayer = undefined;
}
