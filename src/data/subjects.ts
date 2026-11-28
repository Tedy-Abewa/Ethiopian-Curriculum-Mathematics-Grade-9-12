export type Subject = {
  id: string;
  name: string;
  icon: string;
  accentColor: string;
  softBackgroundColor: string;
  description: string;
  order: number;
  units?: string[];
};

export const SUBJECTS: Subject[] = [
  {
    id: 'mathematics',
    name: 'Mathematics',
    icon: '🧮',
    accentColor: '#5946C7',
    softBackgroundColor: '#F1EEFF',
    description: 'Build clear methods for solving problems, one step at a time.',
    order: 1,
    units: ['Number', 'Algebra'],
  },
  {
    id: 'physics',
    name: 'Physics',
    icon: '⚛️',
    accentColor: '#087B70',
    softBackgroundColor: '#E8F7F4',
    description: 'Explore motion, forces, energy, and the world around you.',
    order: 2,
    units: ['Mechanics'],
  },
  {
    id: 'chemistry',
    name: 'Chemistry',
    icon: '🧪',
    accentColor: '#A24D8F',
    softBackgroundColor: '#F9EDF6',
    description: 'Discover the materials and reactions that make up our world.',
    order: 3,
    units: ['Matter'],
  },
];
