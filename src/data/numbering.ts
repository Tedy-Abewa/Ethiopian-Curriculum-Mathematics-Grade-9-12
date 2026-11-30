import {NUMBER_DISPLAY_FORMAT} from './curriculum';

export function formatCurriculumNumber(value: string): string {
  if (NUMBER_DISPLAY_FORMAT === 'hierarchical') return value;
  const parts = value.split('.');
  return parts.map((_, index) => {
    const number = parts.slice(0, index + 1).join('.');
    if (index === 0) return `Chapter ${number}`;
    if (index === 1) return `Section ${number}`;
    return `Sub-section ${number}`;
  }).join(' · ');
}
