const {pathToFileURL} = require('node:url');
const path = require('node:path');

function textOf(nodes = []) {
  return nodes.map((node) => node.value ?? textOf(node.children)).join('');
}

function attribute(name, value) {
  return {type: 'mdxJsxAttribute', name, value: String(value)};
}

function standaloneLink(paragraph) {
  const children = (paragraph.children ?? []).filter((node) => node.type !== 'text' || node.value.trim());
  if (children.length !== 1) return null;
  const child = children[0];
  if (child.type === 'link' || child.type === 'linkReference') {
    return {url: child.url ?? child.identifier, label: textOf(child.children).trim()};
  }
  if (child.type === 'text') {
    const match = child.value.trim().match(/^<?(https?:\/\/[^\s>]+)>?$/i);
    if (match) return {url: match[1], label: ''};
  }
  return null;
}

module.exports = function youtubeVideoLinks() {
  return async (tree, file) => {
    const moduleUrl = pathToFileURL(path.resolve(__dirname, '../../src/data/parseYouTubeUrl.mjs')).href;
    const {parseYouTubeUrl, formatYouTubeTime} = await import(moduleUrl);
    const discovered = [];
    const visit = (node, parent, index) => {
      if (node.type === 'paragraph') {
        const candidate = standaloneLink(node);
        if (candidate?.url) {
          const parsed = parseYouTubeUrl(candidate.url);
          if (parsed.videoId || parsed.playlistId) {
            const label = candidate.label.replace(/\s+Video\s*$/i, '').trim();
            const attributes = [attribute('url', candidate.url)];
            if (label && label !== candidate.url) attributes.push(attribute('label', label));
            if (parsed.start != null) attributes.push(attribute('start', formatYouTubeTime(parsed.start)));
            parent.children[index] = {
              type: 'mdxJsxFlowElement',
              name: 'WatchCard',
              attributes,
              children: [],
              data: {estree: {type: 'Program', body: [], sourceType: 'module'}},
            };
            discovered.push({url: candidate.url, label: label || undefined, ...parsed});
            return;
          }
        }
      }
      (node.children ?? []).forEach((child, childIndex) => visit(child, node, childIndex));
    };
    if (tree.children) tree.children.forEach((child, index) => visit(child, tree, index));
    file.data.youtubeVideoLinks = discovered;
  };
};
