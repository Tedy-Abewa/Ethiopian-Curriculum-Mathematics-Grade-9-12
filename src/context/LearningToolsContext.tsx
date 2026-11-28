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

export type TopicRevision = {
  step: number;
  dueDate: string;
};

export type LearningToolsData = {
  version: 1;
  notesByTopic: Record<string, string>;
  predictions: Record<string, {response: string; revealed: boolean}>;
  dailyGoal: number;
  dailyProgress: {date: string; topicIds: string[]};
  revisions: Record<string, TopicRevision>;
};

export type LearningToolsResult =
  | {ok: true}
  | {ok: false; message: string};

type LearningToolsContextValue = {
  data: LearningToolsData;
  ready: boolean;
  storageError: string | null;
  todayTopicCount: number;
  dueTopicIds: string[];
  recordTopicStudied: (topicId: string) => LearningToolsResult;
  saveTopicNotes: (topicId: string, notes: string) => LearningToolsResult;
  savePredictionResponse: (
    predictionId: string,
    response: string,
  ) => LearningToolsResult;
  revealPrediction: (predictionId: string) => LearningToolsResult;
  setDailyGoal: (goal: number) => LearningToolsResult;
  completeRevision: (
    topicId: string,
    remembered: boolean,
  ) => LearningToolsResult;
  replaceLearningTools: (candidate: unknown) => LearningToolsResult;
  resetLearningTools: () => LearningToolsResult;
};

export const LEARNING_TOOLS_STORAGE_KEY = 'study-space-learning-tools-v1';
export const REVISION_INTERVAL_DAYS = [1, 3, 7, 14] as const;

const EMPTY_DATA: LearningToolsData = {
  version: 1,
  notesByTopic: {},
  predictions: {},
  dailyGoal: 2,
  dailyProgress: {date: '', topicIds: []},
  revisions: {},
};

const LearningToolsContext =
  createContext<LearningToolsContextValue | null>(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isLearningToolsData(value: unknown): value is LearningToolsData {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !isRecord(value.notesByTopic) ||
    !Object.values(value.notesByTopic).every(
      (notes) => typeof notes === 'string',
    ) ||
    !isRecord(value.predictions) ||
    !Object.values(value.predictions).every(
      (prediction) =>
        isRecord(prediction) &&
        typeof prediction.response === 'string' &&
        typeof prediction.revealed === 'boolean',
    ) ||
    !Number.isInteger(value.dailyGoal) ||
    Number(value.dailyGoal) < 1 ||
    Number(value.dailyGoal) > 5 ||
    !isRecord(value.dailyProgress) ||
    (value.dailyProgress.date !== '' && !isDateKey(value.dailyProgress.date)) ||
    !Array.isArray(value.dailyProgress.topicIds) ||
    !value.dailyProgress.topicIds.every((topicId) => typeof topicId === 'string') ||
    !isRecord(value.revisions)
  ) {
    return false;
  }

  return Object.values(value.revisions).every(
    (revision) =>
      isRecord(revision) &&
      Number.isInteger(revision.step) &&
      Number(revision.step) >= 0 &&
      Number(revision.step) < REVISION_INTERVAL_DAYS.length &&
      isDateKey(revision.dueDate),
  );
}

export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year!, month! - 1, day!);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

function predictionStorageId(topicId: string, predictionId: string): string {
  return `${topicId}:${predictionId}`;
}

export function LearningToolsProvider({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  const [data, setData] = useState(EMPTY_DATA);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const dataRef = useRef(data);
  const readyRef = useRef(false);

  useEffect(() => {
    let restoredData = EMPTY_DATA;
    try {
      const saved = window.localStorage.getItem(LEARNING_TOOLS_STORAGE_KEY);
      if (saved !== null) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(saved) as unknown;
        } catch (error) {
          if (error instanceof SyntaxError) {
            setStorageError(
              'Saved study tools are unreadable. Your existing progress is unchanged.',
            );
          } else {
            throw error;
          }
        }

        if (parsed !== undefined) {
          if (isLearningToolsData(parsed)) {
            restoredData = parsed;
          } else {
            setStorageError(
              'Saved study tools have an unsupported format. Your existing progress is unchanged.',
            );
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

    dataRef.current = restoredData;
    setData(restoredData);
    readyRef.current = true;
    setReady(true);
  }, []);

  const persist = useCallback(
    (next: LearningToolsData): LearningToolsResult => {
      if (!readyRef.current) {
        return {ok: false, message: 'Study tools are still loading.'};
      }

      try {
        window.localStorage.setItem(
          LEARNING_TOOLS_STORAGE_KEY,
          JSON.stringify(next),
        );
      } catch (error) {
        if (error instanceof DOMException) {
          const message = 'This browser could not save your study tools.';
          setStorageError(message);
          return {ok: false, message};
        }
        throw error;
      }

      dataRef.current = next;
      setData(next);
      setStorageError(null);
      return {ok: true};
    },
    [],
  );

  const recordTopicStudied = useCallback(
    (topicId: string): LearningToolsResult => {
      const current = dataRef.current;
      const today = localDateKey(new Date());
      const currentDailyProgress =
        current.dailyProgress.date === today
          ? current.dailyProgress
          : {date: today, topicIds: []};
      const topicIds = currentDailyProgress.topicIds.includes(topicId)
        ? currentDailyProgress.topicIds
        : [...currentDailyProgress.topicIds, topicId];
      const revisions = current.revisions[topicId]
        ? current.revisions
        : {
            ...current.revisions,
            [topicId]: {step: 0, dueDate: addDays(today, 1)},
          };

      return persist({
        ...current,
        dailyProgress: {...currentDailyProgress, topicIds},
        revisions,
      });
    },
    [persist],
  );

  const saveTopicNotes = useCallback(
    (topicId: string, notes: string): LearningToolsResult => {
      const current = dataRef.current;
      return persist({
        ...current,
        notesByTopic: {...current.notesByTopic, [topicId]: notes},
      });
    },
    [persist],
  );

  const savePredictionResponse = useCallback(
    (predictionId: string, response: string): LearningToolsResult => {
      const current = dataRef.current;
      const previous = current.predictions[predictionId];
      return persist({
        ...current,
        predictions: {
          ...current.predictions,
          [predictionId]: {
            response,
            revealed: previous?.revealed ?? false,
          },
        },
      });
    },
    [persist],
  );

  const revealPrediction = useCallback(
    (predictionId: string): LearningToolsResult => {
      const current = dataRef.current;
      const previous = current.predictions[predictionId] ?? {
        response: '',
        revealed: false,
      };
      return persist({
        ...current,
        predictions: {
          ...current.predictions,
          [predictionId]: {...previous, revealed: true},
        },
      });
    },
    [persist],
  );

  const setDailyGoal = useCallback(
    (goal: number): LearningToolsResult => {
      if (!Number.isInteger(goal) || goal < 1 || goal > 5) {
        return {ok: false, message: 'Choose a daily goal from 1 to 5 topics.'};
      }
      return persist({...dataRef.current, dailyGoal: goal});
    },
    [persist],
  );

  const completeRevision = useCallback(
    (topicId: string, remembered: boolean): LearningToolsResult => {
      const current = dataRef.current;
      const revision = current.revisions[topicId];
      if (!revision || revision.dueDate > localDateKey(new Date())) {
        return {ok: false, message: 'This topic is not due for review yet.'};
      }

      if (!remembered) {
        return persist({
          ...current,
          revisions: {
            ...current.revisions,
            [topicId]: {
              step: 0,
              dueDate: addDays(localDateKey(new Date()), 1),
            },
          },
        });
      }

      const nextStep = revision.step + 1;
      const revisions = {...current.revisions};
      if (nextStep === REVISION_INTERVAL_DAYS.length) {
        delete revisions[topicId];
      } else {
        revisions[topicId] = {
          step: nextStep,
          dueDate: addDays(
            localDateKey(new Date()),
            REVISION_INTERVAL_DAYS[nextStep]!,
          ),
        };
      }

      return persist({...current, revisions});
    },
    [persist],
  );

  const replaceLearningTools = useCallback(
    (candidate: unknown): LearningToolsResult =>
      isLearningToolsData(candidate)
        ? persist(candidate)
        : {ok: false, message: 'This file contains invalid local study-tool data.'},
    [persist],
  );
  const resetLearningTools = useCallback(
    () => persist(EMPTY_DATA),
    [persist],
  );

  const today = localDateKey(new Date());
  const todayTopicCount =
    data.dailyProgress.date === today ? data.dailyProgress.topicIds.length : 0;
  const dueTopicIds = Object.entries(data.revisions)
    .filter(([, revision]) => revision.dueDate <= today)
    .map(([topicId]) => topicId);

  const value = useMemo(
    () => ({
      data,
      ready,
      storageError,
      todayTopicCount,
      dueTopicIds,
      recordTopicStudied,
      saveTopicNotes,
      savePredictionResponse,
      revealPrediction,
      setDailyGoal,
      completeRevision,
      replaceLearningTools,
      resetLearningTools,
    }),
    [
      data,
      ready,
      storageError,
      todayTopicCount,
      dueTopicIds,
      recordTopicStudied,
      saveTopicNotes,
      savePredictionResponse,
      revealPrediction,
      setDailyGoal,
      completeRevision,
      replaceLearningTools,
      resetLearningTools,
    ],
  );

  return (
    <LearningToolsContext.Provider value={value}>
      {children}
    </LearningToolsContext.Provider>
  );
}

export function useLearningTools(): LearningToolsContextValue {
  const context = useContext(LearningToolsContext);
  if (context === null) {
    throw new Error(
      'useLearningTools must be used within a LearningToolsProvider.',
    );
  }
  return context;
}

export function getPredictionStorageId(
  topicId: string,
  predictionId: string,
): string {
  return predictionStorageId(topicId, predictionId);
}
