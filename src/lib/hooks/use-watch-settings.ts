'use client';

import { useCallback, useMemo } from 'react';
import { logger } from '@/lib/logger';
import { useCurrentUser, saveUserSettings } from './use-auth';
import { readLegacyLocalSettings } from './legacy-settings';
import type { WatchSettings } from '@/types';

export type { WatchSettings };

// Settings used to live in localStorage (per device). They now live on the
// user record; the old local values only serve as defaults until the user
// changes something.
const LEGACY_STORAGE_KEY = 'offcourselearn:watchSettings';

const DEFAULT_SETTINGS: WatchSettings = {
  autoMarkWatched: false,
  autoPlayNext: false,
  skipSeconds: 10,
  pauseOnBookmark: false,
};

export function useWatchSettings() {
  const { user } = useCurrentUser();
  const stored = user?.settings?.watch;

  const settings = useMemo<WatchSettings>(
    () => ({
      ...DEFAULT_SETTINGS,
      ...(stored ? {} : readLegacyLocalSettings<WatchSettings>(LEGACY_STORAGE_KEY)),
      ...(stored ?? {}),
    }),
    [stored]
  );

  const save = useCallback((next: WatchSettings, message: string) => {
    logger.info('SETTINGS', message);
    void saveUserSettings('watch', next);
  }, []);

  const setAutoMarkWatched = useCallback(
    (value: boolean) => {
      const next: WatchSettings = {
        ...settings,
        autoMarkWatched: value,
        // Disabling autoMarkWatched also disables autoPlayNext
        autoPlayNext: value ? settings.autoPlayNext : false,
      };
      save(next, `Watch setting changed: autoMarkWatched=${value}${!value && settings.autoPlayNext ? ', autoPlayNext=false (forced off)' : ''}`);
    },
    [settings, save]
  );

  const setAutoPlayNext = useCallback(
    (value: boolean) => {
      const next: WatchSettings = {
        ...settings,
        autoPlayNext: value,
        // Enabling autoPlayNext requires autoMarkWatched
        autoMarkWatched: value ? true : settings.autoMarkWatched,
      };
      save(next, `Watch setting changed: autoPlayNext=${value}${value && !settings.autoMarkWatched ? ', autoMarkWatched=true (forced on)' : ''}`);
    },
    [settings, save]
  );

  const setSkipSeconds = useCallback(
    (value: number) => {
      const next: WatchSettings = { ...settings, skipSeconds: Math.max(1, value) };
      save(next, `Watch setting changed: skipSeconds=${next.skipSeconds}`);
    },
    [settings, save]
  );

  const setPauseOnBookmark = useCallback(
    (value: boolean) => {
      const next: WatchSettings = { ...settings, pauseOnBookmark: value };
      save(next, `Watch setting changed: pauseOnBookmark=${value}`);
    },
    [settings, save]
  );

  return { settings, setAutoMarkWatched, setAutoPlayNext, setSkipSeconds, setPauseOnBookmark };
}
