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
import {PROFILE_AVATARS, PROFILE_AVATAR_COLORS, PROFILE_LEVELS} from '@site/src/data/profile';
import {SUBJECTS} from '@site/src/data/subjects';
import {SITE_CONFIG} from '@site/src/constants/site';

export type VideoWatchStatus = 'partly' | 'finished';

export type ProfileReport = {
  id: string;
  title: string;
  createdAt: string;
  url: string;
};

export type ProfileData = {
  version: 1;
  displayName: string;
  level: string;
  avatarEmoji: string;
  avatarColor: string;
  learningSince: string | null;
  favouriteSubjectIds: string[];
  onboardingComplete: boolean;
  reports: ProfileReport[];
  extendedChallengeTime: boolean;
  videoWatchStates: Record<string, VideoWatchStatus>;
  videoPromptsSeen: Record<string, string>;
};

export type ProfileResult =
  | {ok: true; message: string}
  | {ok: false; message: string};

type ProfileContextValue = {
  profile: ProfileData;
  ready: boolean;
  storageError: string | null;
  updateProfile: (
    changes: Partial<Omit<ProfileData, 'version' | 'reports' | 'videoWatchStates' |     'videoPromptsSeen'>>,
  ) => ProfileResult;
  addReport: (report: Omit<ProfileReport, 'id' | 'createdAt'>) => ProfileResult;
  recordVideoProgress: (videoId: string, status: VideoWatchStatus) => ProfileResult;
  markVideoPromptSeen: (videoId: string) => ProfileResult;
  hasSeenVideoPrompt: (videoId: string) => boolean;
  replaceProfile: (candidate: unknown) => ProfileResult;
  resetProfile: () => ProfileResult;
};

export const PROFILE_STORAGE_KEY = 'profile.v1';

export function createEmptyProfile(): ProfileData {
  return {
    version: 1,
    displayName: '',
    level: PROFILE_LEVELS[0],
    avatarEmoji: PROFILE_AVATARS[0],
    avatarColor: PROFILE_AVATAR_COLORS[0],
    learningSince: null,
    favouriteSubjectIds: [],
    onboardingComplete: false,
    reports: [],
    extendedChallengeTime: false,
    videoWatchStates: {},
    videoPromptsSeen: {},
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isProfileReport(value: unknown): value is ProfileReport {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.url === 'string' &&
    value.url.startsWith(`${SITE_CONFIG.repositoryUrl}/issues/new?`)
  );
}

export function isProfileData(value: unknown): value is ProfileData {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    typeof value.displayName !== 'string' ||
    value.displayName.length > 60 ||
    typeof value.level !== 'string' ||
    !PROFILE_LEVELS.some((level) => level === value.level) ||
    typeof value.avatarEmoji !== 'string' ||
    !PROFILE_AVATARS.some((avatar) => avatar === value.avatarEmoji) ||
    typeof value.avatarColor !== 'string' ||
    !PROFILE_AVATAR_COLORS.some((color) => color === value.avatarColor) ||
    (value.learningSince !== null &&
      (typeof value.learningSince !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value.learningSince))) ||
    !Array.isArray(value.favouriteSubjectIds) ||
    !value.favouriteSubjectIds.every((id) => typeof id === 'string') ||
    typeof value.onboardingComplete !== 'boolean' ||
    !Array.isArray(value.reports) ||
    !value.reports.every(isProfileReport) ||
    typeof value.extendedChallengeTime !== 'boolean' ||
    !isRecord(value.videoWatchStates) ||
    !Object.values(value.videoWatchStates).every(
      (status) => status === 'partly' || status === 'finished',
    ) ||
    !isRecord(value.videoPromptsSeen) ||
    !Object.values(value.videoPromptsSeen).every((date) =>
      typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date),
    )
  ) {
    return false;
  }

  const knownSubjects = new Set(SUBJECTS.map((subject) => subject.id));
  return value.favouriteSubjectIds.every((id) => knownSubjects.has(id));
}

function todayKey(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  const [profile, setProfile] = useState<ProfileData>(createEmptyProfile);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const profileRef = useRef(profile);
  const readyRef = useRef(false);

  useEffect(() => {
    let restored = createEmptyProfile();
    try {
      const saved = window.localStorage.getItem(PROFILE_STORAGE_KEY);
      if (saved !== null) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(saved) as unknown;
        } catch (error) {
          if (error instanceof SyntaxError) {
            setStorageError('Saved profile data is unreadable. Your data was not changed.');
          } else {
            throw error;
          }
        }
        if (parsed !== undefined) {
          if (isProfileData(parsed)) {
            restored = parsed;
          } else {
            setStorageError('Saved profile data has an unsupported format. Your data was not changed.');
          }
        }
      }
    } catch (error) {
      if (error instanceof DOMException) {
        setStorageError('This browser does not allow access to profile storage.');
      } else {
        throw error;
      }
    }

    profileRef.current = restored;
    setProfile(restored);
    readyRef.current = true;
    setReady(true);
  }, []);

  const persist = useCallback((next: ProfileData): ProfileResult => {
    if (!readyRef.current) {
      return {ok: false, message: 'Profile data is still loading.'};
    }
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      if (error instanceof DOMException) {
        const message = 'This browser could not save your profile data.';
        setStorageError(message);
        return {ok: false, message};
      }
      throw error;
    }
    profileRef.current = next;
    setProfile(next);
    setStorageError(null);
    return {ok: true, message: ''};
  }, []);

  const updateProfile = useCallback(
    (
      changes: Partial<Omit<ProfileData, 'version' | 'reports' | 'videoWatchStates' | 'videoPromptsSeen'>>,
    ) => {
      const current = profileRef.current;
      const next = {
        ...current,
        ...changes,
        learningSince: current.learningSince ?? todayKey(),
      };
      return persist(next);
    },
    [persist],
  );

  const addReport = useCallback(
    (report: Omit<ProfileReport, 'id' | 'createdAt'>) => {
      if (!report.url.startsWith(`${SITE_CONFIG.repositoryUrl}/issues/new?`)) {
        return {ok: false, message: 'Only this site’s pre-filled issue links can be saved.'};
      }
      const now = new Date();
      const nextReport: ProfileReport = {
        ...report,
        id: `${now.getTime()}-${profileRef.current.reports.length}`,
        createdAt: now.toISOString(),
      };
      return persist({
        ...profileRef.current,
        reports: [...profileRef.current.reports, nextReport],
      });
    },
    [persist],
  );

  const recordVideoProgress = useCallback(
    (videoId: string, status: VideoWatchStatus) => {
      const current = profileRef.current;
      const previous = current.videoWatchStates[videoId];
      if (previous === 'finished' || previous === status) {
        return {ok: true, message: ''} as const;
      }
      return persist({
        ...current,
        videoWatchStates: {...current.videoWatchStates, [videoId]: status},
      });
    },
    [persist],
  );

  const markVideoPromptSeen = useCallback(
    (videoId: string) =>
      persist({
        ...profileRef.current,
        videoPromptsSeen: {
          ...profileRef.current.videoPromptsSeen,
          [videoId]: todayKey(),
        },
      }),
    [persist],
  );

  const hasSeenVideoPrompt = useCallback(
    (videoId: string) =>
      profileRef.current.videoPromptsSeen[videoId] === todayKey(),
    [],
  );

  const replaceProfile = useCallback(
    (candidate: unknown): ProfileResult =>
      isProfileData(candidate)
        ? persist(candidate)
        : {ok: false, message: 'This file contains invalid profile data.'},
    [persist],
  );

  const resetProfile = useCallback(
    () => persist(createEmptyProfile()),
    [persist],
  );

  const value = useMemo(
    () => ({
      profile,
      ready,
      storageError,
      updateProfile,
      addReport,
      recordVideoProgress,
      markVideoPromptSeen,
      hasSeenVideoPrompt,
      replaceProfile,
      resetProfile,
    }),
    [
      profile,
      ready,
      storageError,
      updateProfile,
      addReport,
      recordVideoProgress,
      markVideoPromptSeen,
      hasSeenVideoPrompt,
      replaceProfile,
      resetProfile,
    ],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const context = useContext(ProfileContext);
  if (context === null) {
    throw new Error('useProfile must be used within a ProfileProvider.');
  }
  return context;
}
