'use client';

import { useState, useEffect, useCallback } from 'react';
import { logger } from '@/lib/logger';

const STORAGE_KEY = 'offcourselearn:watchSettings';

export interface WatchSettings {
  autoMarkWatched: boolean;
  autoPlayNext: boolean;
  skipSeconds: number;
  pauseOnBookmark: boolean;
}

const DEFAULT_SETTINGS: WatchSettings = {
  autoMarkWatched: false,
  autoPlayNext: false,
  skipSeconds: 10,
  pauseOnBookmark: false,
};

function loadSettings(): WatchSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: WatchSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function useWatchSettings() {
  const [settings, setSettings] = useState<WatchSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    setSettings(loadSettings());
  }, []);

  const setAutoMarkWatched = useCallback((value: boolean) => {
    setSettings((prev) => {
      const next: WatchSettings = {
        ...prev,
        autoMarkWatched: value,
        // Disabling autoMarkWatched also disables autoPlayNext
        autoPlayNext: value ? prev.autoPlayNext : false,
      };
      saveSettings(next);
      logger.info('SETTINGS', `Watch setting changed: autoMarkWatched=${value}${!value && prev.autoPlayNext ? ', autoPlayNext=false (forced off)' : ''}`);
      return next;
    });
  }, []);

  const setAutoPlayNext = useCallback((value: boolean) => {
    setSettings((prev) => {
      const next: WatchSettings = {
        ...prev,
        autoPlayNext: value,
        // Enabling autoPlayNext requires autoMarkWatched
        autoMarkWatched: value ? true : prev.autoMarkWatched,
      };
      saveSettings(next);
      logger.info('SETTINGS', `Watch setting changed: autoPlayNext=${value}${value && !prev.autoMarkWatched ? ', autoMarkWatched=true (forced on)' : ''}`);
      return next;
    });
  }, []);

  const setSkipSeconds = useCallback((value: number) => {
    setSettings((prev) => {
      const next: WatchSettings = { ...prev, skipSeconds: Math.max(1, value) };
      saveSettings(next);
      logger.info('SETTINGS', `Watch setting changed: skipSeconds=${next.skipSeconds}`);
      return next;
    });
  }, []);

  const setPauseOnBookmark = useCallback((value: boolean) => {
    setSettings((prev) => {
      const next: WatchSettings = { ...prev, pauseOnBookmark: value };
      saveSettings(next);
      logger.info('SETTINGS', `Watch setting changed: pauseOnBookmark=${value}`);
      return next;
    });
  }, []);

  return { settings, setAutoMarkWatched, setAutoPlayNext, setSkipSeconds, setPauseOnBookmark };
}
