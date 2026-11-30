import {GRADES} from '@site/src/data/grades';

export const PROFILE_LEVELS = [...GRADES.map((grade) => grade.name), 'Other'] as const;

export const PROFILE_AVATARS = ['📚', '🌱', '🧠', '🚀', '🌟', '🎯'] as const;

export const PROFILE_AVATAR_COLORS = [
  '#5946C7',
  '#087B70',
  '#A24D8F',
  '#B85C22',
  '#2962A3',
] as const;
