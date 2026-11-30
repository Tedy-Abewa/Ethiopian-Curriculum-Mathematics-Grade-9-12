import test from 'node:test';
import assert from 'node:assert/strict';
import {playerStarted, registerPlayer, reservePlayerActivation, unregisterPlayer} from '../src/data/youtubePlayerCoordinator.mjs';

function mockPlayer() {
  return {pauseCount: 0, pauseVideo() {this.pauseCount++;}};
}

test('selecting a second card pauses the active player', () => {
  const first = mockPlayer();
  const second = mockPlayer();
  const firstActivation = reservePlayerActivation();
  assert.equal(registerPlayer(first, firstActivation), true);
  const secondActivation = reservePlayerActivation();
  assert.equal(first.pauseCount, 1);
  assert.equal(registerPlayer(second, secondActivation), true);
  unregisterPlayer(second);
});

test('starting another already-loaded player pauses the current player', () => {
  const first = mockPlayer();
  const second = mockPlayer();
  const firstActivation = reservePlayerActivation();
  registerPlayer(first, firstActivation);
  playerStarted(second);
  assert.equal(first.pauseCount, 1);
  unregisterPlayer(second);
});

test('a late player initialization cannot replace the latest selected card', () => {
  const late = mockPlayer();
  const current = mockPlayer();
  const lateActivation = reservePlayerActivation();
  const currentActivation = reservePlayerActivation();
  assert.equal(registerPlayer(current, currentActivation), true);
  assert.equal(registerPlayer(late, lateActivation), false);
  assert.equal(late.pauseCount, 1);
  unregisterPlayer(current);
});
