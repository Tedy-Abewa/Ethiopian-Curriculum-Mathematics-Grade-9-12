import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {parseYouTubeUrl, formatYouTubeTime} from '../src/data/parseYouTubeUrl.mjs';

test('parses a short URL and numeric query start', () => {
  assert.deepEqual(parseYouTubeUrl('https://youtu.be/d8T6FvitvZY?t=90'), {
    videoId: 'd8T6FvitvZY', start: 90, playlistId: undefined,
  });
});

test('parses watch, embed, shorts, live, and playlist URLs', () => {
  assert.equal(parseYouTubeUrl('https://www.youtube.com/watch?v=d8T6FvitvZY').videoId, 'd8T6FvitvZY');
  assert.equal(parseYouTubeUrl('https://youtube.com/embed/d8T6FvitvZY').videoId, 'd8T6FvitvZY');
  assert.equal(parseYouTubeUrl('https://youtube.com/shorts/d8T6FvitvZY').videoId, 'd8T6FvitvZY');
  assert.equal(parseYouTubeUrl('https://youtube.com/live/d8T6FvitvZY').videoId, 'd8T6FvitvZY');
  assert.equal(parseYouTubeUrl('https://youtube.com/playlist?list=PL1234567890').playlistId, 'PL1234567890');
});

test('parses minute-second and fragment start times', () => {
  assert.equal(parseYouTubeUrl('https://youtube.com/watch?v=d8T6FvitvZY&t=1m30s').start, 90);
  assert.equal(parseYouTubeUrl('https://youtube.com/embed/d8T6FvitvZY#t=90').start, 90);
  assert.equal(formatYouTubeTime(90), '1:30');
});

test('remark converts a standalone YouTube link to WatchCard with its label and start', async () => {
  const require = createRequire(import.meta.url);
  const plugin = require('../plugins/youtube-video-links/index.js')();
  const tree = {type: 'root', children: [{type: 'paragraph', children: [{
    type: 'link',
    url: 'https://youtu.be/d8T6FvitvZY?t=90',
    children: [{type: 'text', value: 'Linear graphs Video'}],
  }]}]};
  const file = {data: {}};
  await plugin(tree, file);
  assert.equal(tree.children[0].type, 'mdxJsxFlowElement');
  assert.equal(tree.children[0].name, 'WatchCard');
  assert.deepEqual(tree.children[0].attributes.map(({name, value}) => [name, value]), [
    ['url', 'https://youtu.be/d8T6FvitvZY?t=90'],
    ['label', 'Linear graphs'],
    ['start', '1:30'],
  ]);
  assert.equal(file.data.youtubeVideoLinks[0].videoId, 'd8T6FvitvZY');
});
