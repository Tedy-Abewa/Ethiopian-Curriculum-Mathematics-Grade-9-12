import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

export type TextSize = 'standard' | 'large' | 'larger';

export type SiteSettings = {
  version: 1;
  textSize: TextSize;
  animationsEnabled: boolean;
  hideStreakAndXp: boolean;
};

type SettingsContextValue = {
  settings: SiteSettings;
  ready: boolean;
  storageError: string | null;
  updateSettings: (changes: Partial<Omit<SiteSettings, 'version'>>) => void;
  replaceSettings: (candidate: unknown) => SettingsActionResult;
  resetSettings: () => SettingsActionResult;
};

export const SETTINGS_STORAGE_KEY = 'study-space-settings-v1';

export type SettingsActionResult =
  | {ok: true}
  | {ok: false; message: string};

export const DEFAULT_SETTINGS: SiteSettings = {
  version: 1,
  textSize: 'standard',
  animationsEnabled: true,
  hideStreakAndXp: false,
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function isSiteSettings(value: unknown): value is SiteSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 1 &&
    (candidate.textSize === 'standard' ||
      candidate.textSize === 'large' ||
      candidate.textSize === 'larger') &&
    typeof candidate.animationsEnabled === 'boolean' &&
    typeof candidate.hideStreakAndXp === 'boolean'
  );
}

function applyDocumentSettings(settings: SiteSettings): void {
  const root = document.documentElement;
  const prefersReducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  root.dataset.textSize = settings.textSize;
  root.dataset.animations =
    settings.animationsEnabled && !prefersReducedMotion ? 'on' : 'off';
}

export function SettingsProvider({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  const persistSettings = useCallback((next: SiteSettings): SettingsActionResult => {
    setSettings(next);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      setStorageError(null);
      return {ok: true};
    } catch (error) {
      if (error instanceof DOMException) {
        const message =
          'Your setting changed for this visit, but browser storage is unavailable so it may not be saved.';
        setStorageError(message);
        return {ok: false, message};
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    let restoredSettings = DEFAULT_SETTINGS;

    try {
      const saved = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (isSiteSettings(parsed)) {
          restoredSettings = parsed;
        } else {
          setStorageError(
            'Saved settings are not in a supported format. Defaults are being used.',
          );
        }
      }
    } catch (error) {
      if (error instanceof SyntaxError) {
        setStorageError(
          'Saved settings could not be read. Defaults are being used.',
        );
      } else if (error instanceof DOMException) {
        setStorageError(
          'Browser storage is unavailable. Settings will not persist.',
        );
      } else {
        throw error;
      }
    }

    setSettings(restoredSettings);
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      applyDocumentSettings(settings);
    }
  }, [ready, settings]);

  useEffect(() => {
    const preference = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    );
    if (!preference) {
      return;
    }

    const handlePreferenceChange = () => applyDocumentSettings(settings);
    preference.addEventListener?.('change', handlePreferenceChange);
    return () =>
      preference.removeEventListener?.('change', handlePreferenceChange);
  }, [settings]);

  const updateSettings = useCallback(
    (changes: Partial<Omit<SiteSettings, 'version'>>) => {
      const next = {...settings, ...changes};
      persistSettings(next);
    },
    [settings, persistSettings],
  );

  const replaceSettings = useCallback(
    (candidate: unknown): SettingsActionResult =>
      isSiteSettings(candidate)
        ? persistSettings(candidate)
        : {ok: false, message: 'This file contains invalid settings.'},
    [persistSettings],
  );
  const resetSettings = useCallback(
    () => persistSettings(DEFAULT_SETTINGS),
    [persistSettings],
  );

  const value = useMemo(
    () => ({
      settings,
      ready,
      storageError,
      updateSettings,
      replaceSettings,
      resetSettings,
    }),
    [settings, ready, storageError, updateSettings, replaceSettings, resetSettings],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSiteSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (context === null) {
    throw new Error('useSiteSettings must be used within a SettingsProvider.');
  }
  return context;
}
