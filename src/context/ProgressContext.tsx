import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import styles from './ProgressContext.module.css';

export type TopicStatus = 'not-started' | 'in-progress' | 'mastered';
export type JourneyMilestone = 'read' | 'watch';

export type TopicProgress = {
  notesViewed: boolean;
  watchSectionViewed: boolean;
  practiceAttempted: boolean;
  attempts: number;
  correctAnswers: number;
  bestQuizScore: number;
  status: TopicStatus;
};

export type WeakSpot = {
  id: string;
  topicId: string;
  title: string;
  markedAt: string;
};

export type ProgressData = {
  version: 1;
  lastActiveTopicId: string | null;
  topics: Record<string, TopicProgress>;
  streak: {
    current: number;
    longest: number;
    lastActivityDate: string | null;
  };
  xp: number;
  weakSpots: WeakSpot[];
  rewardedCorrectAnswerIds: string[];
  activityByDate?: Record<string, number>;
  studySecondsByDate?: Record<string, number>;
  masteredChapterIds?: string[];
  bookmarkedNodeIds?: string[];
};

export type ProgressActionResult =
  | {ok: true}
  | {ok: false; message: string};

export type SaveWeakSpotResult =
  | {ok: true; alreadySaved: boolean}
  | {ok: false; message: string};

type QuizAnswerResult = {
  questionId: string;
  correct: boolean;
};

type ProgressContextValue = {
  progress: ProgressData;
  ready: boolean;
  storageError: string | null;
  recordTopicOpened: (topicId: string) => void;
  recordJourneyMilestone: (
    topicId: string,
    milestone: JourneyMilestone,
  ) => void;
  recordExerciseResult: (
    topicId: string,
    answerId: string,
    correct: boolean,
  ) => void;
  recordQuizResult: (
    topicId: string,
    quizId: string,
    answers: QuizAnswerResult[],
    score: number,
  ) => void;
  recordChapterReview: (chapterId: string, score: number) => {ok: true; mastered: boolean} | {ok: false; message: string};
  toggleBookmark: (nodeId: string) => ProgressActionResult;
  recordStudyTime: (topicId: string, seconds: number) => void;
  addWeakSpot: (spot: WeakSpot) => SaveWeakSpotResult;
  replaceProgress: (candidate: unknown) => ProgressActionResult;
  resetProgress: () => ProgressActionResult;
};

export const PROGRESS_STORAGE_KEY = 'study-space-progress-v1';
const LEGACY_WEAK_SPOTS_STORAGE_KEY = 'study-space-weak-spots-v1';

export function createEmptyProgress(): ProgressData {
  return {
    version: 1,
    lastActiveTopicId: null,
    topics: {},
    streak: {
      current: 0,
      longest: 0,
      lastActivityDate: null,
    },
    xp: 0,
    weakSpots: [],
    rewardedCorrectAnswerIds: [],
    activityByDate: {},
    studySecondsByDate: {},
    masteredChapterIds: [],
    bookmarkedNodeIds: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTopicProgress(value: unknown): value is TopicProgress {
  if (!isRecord(value)) {
    return false;
  }
  return (
    typeof value.notesViewed === 'boolean' &&
    typeof value.watchSectionViewed === 'boolean' &&
    typeof value.practiceAttempted === 'boolean' &&
    Number.isInteger(value.attempts) &&
    Number(value.attempts) >= 0 &&
    Number.isInteger(value.correctAnswers) &&
    Number(value.correctAnswers) >= 0 &&
    Number.isInteger(value.bestQuizScore) &&
    Number(value.bestQuizScore) >= 0 &&
    Number(value.bestQuizScore) <= 100 &&
    (value.status === 'not-started' ||
      value.status === 'in-progress' ||
      value.status === 'mastered')
  );
}

function isWeakSpot(value: unknown): value is WeakSpot {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.topicId === 'string' &&
    typeof value.title === 'string' &&
    typeof value.markedAt === 'string'
  );
}

export function isProgressData(value: unknown): value is ProgressData {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.topics)) {
    return false;
  }

  const topicEntries = Object.values(value.topics);
  if (!topicEntries.every(isTopicProgress) || !isRecord(value.streak)) {
    return false;
  }

  return (
    (value.lastActiveTopicId === null ||
      typeof value.lastActiveTopicId === 'string') &&
    Number.isInteger(value.streak.current) &&
    Number(value.streak.current) >= 0 &&
    Number.isInteger(value.streak.longest) &&
    Number(value.streak.longest) >= Number(value.streak.current) &&
    (value.streak.lastActivityDate === null ||
      typeof value.streak.lastActivityDate === 'string') &&
    Number.isFinite(value.xp) &&
    Number(value.xp) >= 0 &&
    Array.isArray(value.weakSpots) &&
    value.weakSpots.every(isWeakSpot) &&
    Array.isArray(value.rewardedCorrectAnswerIds) &&
    value.rewardedCorrectAnswerIds.every(
      (answerId) => typeof answerId === 'string',
    ) &&
    (value.activityByDate === undefined ||
      (isRecord(value.activityByDate) &&
        Object.values(value.activityByDate).every(
          (count) => Number.isInteger(count) && Number(count) >= 0,
        ))) &&
    (value.studySecondsByDate === undefined ||
      (isRecord(value.studySecondsByDate) &&
        Object.values(value.studySecondsByDate).every(
          (seconds) => Number.isFinite(seconds) && Number(seconds) >= 0,
        ))) &&
    (value.masteredChapterIds === undefined ||
      (Array.isArray(value.masteredChapterIds) && value.masteredChapterIds.every((id) => typeof id === 'string'))) &&
    (value.bookmarkedNodeIds === undefined ||
      (Array.isArray(value.bookmarkedNodeIds) && value.bookmarkedNodeIds.every((id) => typeof id === 'string')))
  );
}

export function normalizeProgressData(candidate: unknown): ProgressData | null {
  if (!isProgressData(candidate)) {
    return null;
  }
  return {
    ...candidate,
    activityByDate: candidate.activityByDate ?? {},
    studySecondsByDate: candidate.studySecondsByDate ?? {},
    masteredChapterIds: candidate.masteredChapterIds ?? [],
    bookmarkedNodeIds: candidate.bookmarkedNodeIds ?? [],
  };
}

function createTopicProgress(): TopicProgress {
  return {
    notesViewed: false,
    watchSectionViewed: false,
    practiceAttempted: false,
    attempts: 0,
    correctAnswers: 0,
    bestQuizScore: 0,
    status: 'not-started',
  };
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function updateStreak(
  current: ProgressData['streak'],
  now: Date,
): ProgressData['streak'] {
  const today = localDateKey(now);
  if (current.lastActivityDate === today) {
    return current;
  }

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const nextCurrent =
    current.lastActivityDate === localDateKey(yesterday)
      ? current.current + 1
      : 1;

  return {
    current: nextCurrent,
    longest: Math.max(current.longest, nextCurrent),
    lastActivityDate: today,
  };
}

function updateTopicStatus(
  topic: TopicProgress,
  mastered = topic.status === 'mastered',
): TopicProgress {
  return {
    ...topic,
    status: mastered
      ? 'mastered'
      : topic.notesViewed || topic.watchSectionViewed || topic.practiceAttempted
        ? 'in-progress'
        : 'not-started',
  };
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  const [progress, setProgress] = useState<ProgressData>(createEmptyProgress);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const progressRef = useRef(progress);
  const readyRef = useRef(false);

  useEffect(() => {
    let loadedProgress = createEmptyProgress();

    try {
      const serialized = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (serialized !== null) {
        let parsed: unknown = undefined;
        try {
          parsed = JSON.parse(serialized) as unknown;
        } catch (error) {
          if (error instanceof SyntaxError) {
            setStorageError(
              'Saved progress is unreadable. Import a valid backup or reset progress.',
            );
          } else {
            throw error;
          }
        }

        if (parsed !== undefined) {
          const normalized = normalizeProgressData(parsed);
          if (normalized) {
            loadedProgress = normalized;
          } else {
            setStorageError(
              'Saved progress has an unsupported format. Import a valid backup or reset progress.',
            );
          }
        }
      } else {
        const legacySerialized = window.localStorage.getItem(
          LEGACY_WEAK_SPOTS_STORAGE_KEY,
        );
        if (legacySerialized !== null) {
          let legacySpots: unknown = undefined;
          try {
            legacySpots = JSON.parse(legacySerialized) as unknown;
          } catch (error) {
            if (error instanceof SyntaxError) {
              setStorageError(
                'Saved weak spots could not be migrated. Export or clear browser storage to continue.',
              );
            } else {
              throw error;
            }
          }

          if (legacySpots !== undefined) {
            if (Array.isArray(legacySpots) && legacySpots.every(isWeakSpot)) {
              loadedProgress = {...loadedProgress, weakSpots: legacySpots};
              window.localStorage.setItem(
                PROGRESS_STORAGE_KEY,
                JSON.stringify(loadedProgress),
              );
              window.localStorage.removeItem(LEGACY_WEAK_SPOTS_STORAGE_KEY);
            } else {
              setStorageError(
                'Saved weak spots have an unsupported format and were not migrated.',
              );
            }
          }
        }
      }
    } catch (error) {
      if (error instanceof DOMException) {
        setStorageError('This browser does not allow access to local storage.');
      } else {
        throw error;
      }
    }

    progressRef.current = loadedProgress;
    setProgress(loadedProgress);
    readyRef.current = true;
    setReady(true);
  }, []);

  const persist = useCallback(
    (nextProgress: ProgressData): ProgressActionResult => {
      if (!readyRef.current) {
        return {ok: false, message: 'Progress is still loading.'};
      }

      try {
        window.localStorage.setItem(
          PROGRESS_STORAGE_KEY,
          JSON.stringify(nextProgress),
        );
      } catch (error) {
        if (error instanceof DOMException) {
          const message = 'This browser could not save your progress.';
          setStorageError(message);
          return {ok: false, message};
        }
        throw error;
      }

      progressRef.current = nextProgress;
      setProgress(nextProgress);
      setStorageError(null);
      return {ok: true};
    },
    [],
  );

  const recordTopicOpened = useCallback(
    (topicId: string) => {
      const current = progressRef.current;
      if (current.lastActiveTopicId === topicId) {
        return;
      }
      persist({...current, lastActiveTopicId: topicId});
    },
    [persist],
  );

  const recordJourneyMilestone = useCallback(
    (topicId: string, milestone: JourneyMilestone) => {
      const current = progressRef.current;
      const existing = current.topics[topicId] ?? createTopicProgress();
      const topic = updateTopicStatus({
        ...existing,
        notesViewed:
          existing.notesViewed || milestone === 'read',
        watchSectionViewed:
          existing.watchSectionViewed || milestone === 'watch',
      });
      const isStudyActivity = milestone === 'read';
      const activityDate = localDateKey(new Date());
      const activityByDate = {...(current.activityByDate ?? {})};
      if (isStudyActivity && !existing.notesViewed) {
        activityByDate[activityDate] =
          (activityByDate[activityDate] ?? 0) + 1;
      }

      persist({
        ...current,
        lastActiveTopicId: topicId,
        topics: {...current.topics, [topicId]: topic},
        streak: isStudyActivity
          ? updateStreak(current.streak, new Date())
          : current.streak,
        activityByDate,
      });
    },
    [persist],
  );

  const recordExerciseResult = useCallback(
    (topicId: string, answerId: string, correct: boolean) => {
      const current = progressRef.current;
      const existing = current.topics[topicId] ?? createTopicProgress();
      const rewardId = `${topicId}:${answerId}`;
      const alreadyRewarded =
        current.rewardedCorrectAnswerIds.includes(rewardId);
      const earnsXp = correct && !alreadyRewarded;
      const topic = updateTopicStatus({
        ...existing,
        practiceAttempted: true,
        attempts: existing.attempts + 1,
        correctAnswers: existing.correctAnswers + Number(correct),
      });
      const activityDate = localDateKey(new Date());
      const activityByDate = {...(current.activityByDate ?? {})};
      activityByDate[activityDate] = (activityByDate[activityDate] ?? 0) + 1;

      persist({
        ...current,
        lastActiveTopicId: topicId,
        topics: {...current.topics, [topicId]: topic},
        streak: updateStreak(current.streak, new Date()),
        xp: current.xp + (earnsXp ? 10 : 0),
        rewardedCorrectAnswerIds: earnsXp
          ? [...current.rewardedCorrectAnswerIds, rewardId]
          : current.rewardedCorrectAnswerIds,
        activityByDate,
      });
    },
    [persist],
  );

  const recordQuizResult = useCallback(
    (
      topicId: string,
      quizId: string,
      answers: QuizAnswerResult[],
      score: number,
    ) => {
      const current = progressRef.current;
      const existing = current.topics[topicId] ?? createTopicProgress();
      const rewarded = new Set(current.rewardedCorrectAnswerIds);
      let xpEarned = 0;
      const topicAnswers = answers.map((answer) => {
        const rewardId = `${topicId}:${quizId}:${answer.questionId}`;
        if (answer.correct && !rewarded.has(rewardId)) {
          rewarded.add(rewardId);
          xpEarned += 10;
        }
        return answer;
      });
      const correctAnswers = topicAnswers.filter((answer) => answer.correct);
      const passed = score >= 80;
      const topic = updateTopicStatus(
        {
          ...existing,
          practiceAttempted: true,
          attempts: existing.attempts + topicAnswers.length,
          correctAnswers: existing.correctAnswers + correctAnswers.length,
          bestQuizScore: Math.max(existing.bestQuizScore, score),
        },
        existing.status === 'mastered' || passed,
      );
      const activityDate = localDateKey(new Date());
      const activityByDate = {...(current.activityByDate ?? {})};
      activityByDate[activityDate] = (activityByDate[activityDate] ?? 0) + 1;

      persist({
        ...current,
        lastActiveTopicId: topicId,
        topics: {...current.topics, [topicId]: topic},
        streak: updateStreak(current.streak, new Date()),
        xp: current.xp + xpEarned,
        rewardedCorrectAnswerIds: [...rewarded],
        activityByDate,
      });
    },
    [persist],
  );

  const addWeakSpot = useCallback(
    (spot: WeakSpot): SaveWeakSpotResult => {
      const current = progressRef.current;
      const alreadySaved = current.weakSpots.some(
        (saved) => saved.id === spot.id && saved.topicId === spot.topicId,
      );
      if (alreadySaved) {
        return {ok: true, alreadySaved: true};
      }

      const result = persist({
        ...current,
        weakSpots: [...current.weakSpots, spot],
      });
      if (result.ok === false) {
        return {ok: false, message: result.message};
      }
      return {ok: true, alreadySaved: false};
    },
    [persist],
  );

  const recordStudyTime = useCallback(
    (topicId: string, seconds: number) => {
      if (!Number.isFinite(seconds) || seconds <= 0) {
        return;
      }
      const current = progressRef.current;
      const date = localDateKey(new Date());
      const studySecondsByDate = {...(current.studySecondsByDate ?? {})};
      studySecondsByDate[date] = (studySecondsByDate[date] ?? 0) + seconds;
      persist({
        ...current,
        lastActiveTopicId: topicId,
        studySecondsByDate,
      });
    },
    [persist],
  );

  const recordChapterReview = useCallback(
    (chapterId: string, score: number) => {
      if (score < 80) return {ok: true as const, mastered: false};
      const current = progressRef.current;
      const masteredChapterIds = current.masteredChapterIds ?? [];
      if (masteredChapterIds.includes(chapterId)) return {ok: true as const, mastered: true};
      const result = persist({...current, masteredChapterIds: [...masteredChapterIds, chapterId]});
      return result.ok === false ? result : {ok: true as const, mastered: true};
    },
    [persist],
  );

  const toggleBookmark = useCallback((nodeId: string): ProgressActionResult => {
    const current = progressRef.current;
    const bookmarks = current.bookmarkedNodeIds ?? [];
    const bookmarkedNodeIds = bookmarks.includes(nodeId)
      ? bookmarks.filter((id) => id !== nodeId)
      : [...bookmarks, nodeId];
    return persist({...current, bookmarkedNodeIds});
  }, [persist]);

  const replaceProgress = useCallback(
    (candidate: unknown): ProgressActionResult => {
      const normalized = normalizeProgressData(candidate);
      if (!normalized) {
        return {
          ok: false,
          message: 'This file is not a valid Study Space progress backup.',
        };
      }
      return persist(normalized);
    },
    [persist],
  );

  const resetProgress = useCallback(
    () => persist(createEmptyProgress()),
    [persist],
  );

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      ready,
      storageError,
      recordTopicOpened,
      recordJourneyMilestone,
      recordExerciseResult,
      recordQuizResult,
      recordChapterReview,
      toggleBookmark,
      recordStudyTime,
      addWeakSpot,
      replaceProgress,
      resetProgress,
    }),
    [
      progress,
      ready,
      storageError,
      recordTopicOpened,
      recordJourneyMilestone,
      recordExerciseResult,
      recordQuizResult,
      recordChapterReview,
      toggleBookmark,
      recordStudyTime,
      addWeakSpot,
      replaceProgress,
      resetProgress,
    ],
  );

  return (
    <ProgressContext.Provider value={value}>
      {storageError && (
        <div className={styles.storageError} role="alert">
          {storageError}
        </div>
      )}
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (context === null) {
    throw new Error('useProgress must be used within a ProgressProvider.');
  }
  return context;
}
