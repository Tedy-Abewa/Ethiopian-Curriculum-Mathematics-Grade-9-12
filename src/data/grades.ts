export type Grade = {
  id: string;
  name: string;
  shortName: string;
  order: number;
  stageLabel?: string;
};

export const GRADES: Grade[] = [
  {id: 'grade-9', name: 'Grade 9', shortName: '9', order: 9, stageLabel: 'Secondary'},
  {id: 'grade-10', name: 'Grade 10', shortName: '10', order: 10, stageLabel: 'Secondary'},
  {id: 'grade-11', name: 'Grade 11', shortName: '11', order: 11, stageLabel: 'Preparatory'},
  {id: 'grade-12', name: 'Grade 12', shortName: '12', order: 12, stageLabel: 'Preparatory'},
];

export const DEFAULT_GRADE_ID = GRADES[0]!.id;
