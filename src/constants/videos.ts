export type VideoDefinition = {
  id: string;
  label: string;
  topicId: string;
  start?: string;
  end?: string;
  madeForKids: boolean;
};

export type RescueClipDefinition = {
  id: string;
  topicId: string;
  label: string;
  start: string;
  end: string;
  madeForKids: boolean;
};

export const VIDEO_LIBRARY = {
  linearEquations: {
    id: 'PLACEHOLDER_LINEAR_EQUATIONS_VIDEO_ID',
    label: 'Solving a linear equation step by step',
    topicId: 'mathematics-linear-equations',
    start: '0:00',
    end: '8:00',
    madeForKids: false,
  },
  fractions: {
    id: 'PLACEHOLDER_FRACTIONS_VIDEO_ID',
    label: 'Equivalent fractions and simplifying',
    topicId: 'mathematics-equivalent-fractions',
    madeForKids: false,
  },
  speedDistance: {
    id: 'PLACEHOLDER_SPEED_DISTANCE_VIDEO_ID',
    label: 'Finding speed from distance and time',
    topicId: 'physics-speed-distance-time',
    madeForKids: false,
  },
} satisfies Record<string, VideoDefinition>;

export const RESCUE_CLIPS_BY_TOPIC = {
  'mathematics-linear-equations': [
    {
      id: VIDEO_LIBRARY.linearEquations.id,
      topicId: 'mathematics-linear-equations',
      label: 'Refresher: keeping both sides balanced',
      start: '0:00',
      end: '2:00',
      madeForKids: VIDEO_LIBRARY.linearEquations.madeForKids,
    },
    {
      id: VIDEO_LIBRARY.linearEquations.id,
      topicId: 'mathematics-linear-equations',
      label: 'Refresher: undoing equation operations',
      start: '2:00',
      end: '5:00',
      madeForKids: VIDEO_LIBRARY.linearEquations.madeForKids,
    },
  ],
  'mathematics-equivalent-fractions': [
    {
      id: VIDEO_LIBRARY.fractions.id,
      topicId: 'mathematics-equivalent-fractions',
      label: 'Refresher: equivalent fractions',
      start: '0:00',
      end: '2:30',
      madeForKids: VIDEO_LIBRARY.fractions.madeForKids,
    },
    {
      id: VIDEO_LIBRARY.fractions.id,
      topicId: 'mathematics-equivalent-fractions',
      label: 'Refresher: finding a common denominator',
      start: '2:30',
      end: '5:00',
      madeForKids: VIDEO_LIBRARY.fractions.madeForKids,
    },
  ],
  'physics-speed-distance-time': [
    {
      id: VIDEO_LIBRARY.speedDistance.id,
      topicId: 'physics-speed-distance-time',
      label: 'Refresher: using the speed formula',
      start: '0:00',
      end: '2:30',
      madeForKids: VIDEO_LIBRARY.speedDistance.madeForKids,
    },
    {
      id: VIDEO_LIBRARY.speedDistance.id,
      topicId: 'physics-speed-distance-time',
      label: 'Refresher: changing units and rearranging the formula',
      start: '2:30',
      end: '5:00',
      madeForKids: VIDEO_LIBRARY.speedDistance.madeForKids,
    },
  ],
} satisfies Record<string, RescueClipDefinition[]>;
