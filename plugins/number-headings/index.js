const path = require('node:path');

module.exports = function numberHeadings(options = {}) {
  return (tree, file) => {
    const parts = String(file.path ?? '').split(path.sep);
    const docsIndex = parts.lastIndexOf('docs');
    if (docsIndex < 0) return;
    const hierarchy = parts.slice(docsIndex + 3);
    const numbers = hierarchy.map((part) => part.match(/^(\d+)-/)?.[1]);
    if (!numbers.length || numbers.some((number) => !number)) return;
    const pageNumber = numbers.map((number) => String(Number(number)));
    const counters = [];
    const visit = (node) => {
      if (node.type === 'heading' && node.depth >= 2 && node.depth <= 4) {
        const level = node.depth - 2;
        const text = (node.children ?? []).map((child) => child.value ?? '').join('');
        const noNumber = text.includes('{#noNumber}') || node.children.some((child) => child.value === '#noNumber') || node.data?.hProperties?.id === 'noNumber';
        if (noNumber) {
          node.children = node.children.filter((child) => !(child.type === 'mdxTextExpression' && child.value === '#noNumber'));
          for (const child of node.children) if (child.type === 'text') child.value = child.value.replace(/\s*\{#noNumber\}\s*$/, '');
          if (node.data?.hProperties?.id === 'noNumber') delete node.data.hProperties.id;
          return;
        }
        counters[level] = (counters[level] ?? 0) + 1;
        counters.length = level + 1;
        const number = [...pageNumber, ...counters].join('.');
        const label = options.numberDisplayFormat === 'chapter-section'
          ? number.split('.').map((_, index, parts) => `${index === 0 ? 'Chapter' : index === 1 ? 'Section' : 'Sub-section'} ${parts.slice(0, index + 1).join('.')}`).join(' · ')
          : number;
        node.children.unshift({type: 'text', value: `${label} `});
      }
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
};
